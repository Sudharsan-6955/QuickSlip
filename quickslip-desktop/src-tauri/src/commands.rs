use crate::db::{ensure_daily_backup, open_and_configure, run_migrations, AppState};
use base64::{engine::general_purpose::STANDARD, Engine as _};
use chrono::Local;
use rand::RngCore;
use rusqlite::{backup::Backup, params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::process::Command;
use std::time::Duration;
use tauri::{AppHandle, Manager, State};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

const DEFAULT_LICENSE_SERVER: &str = match option_env!("QUICKSLIP_LICENSE_SERVER") {
    Some(url) => url,
    None => "https://quickslip-api.quickslip-in.workers.dev",
};

// ======================================================
// HARDWARE DEVICE ID & PASSWORD HASHING
// ======================================================
pub fn get_hardware_device_id() -> String {
    let mut raw = String::new();

    #[cfg(target_os = "windows")]
    {
        let mut cmd = Command::new("reg");
        cmd.args([
            "query",
            r"HKLM\SOFTWARE\Microsoft\Cryptography",
            "/v",
            "MachineGuid",
        ]);
        cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
        if let Ok(output) = cmd.output() {
            let text = String::from_utf8_lossy(&output.stdout);
            for line in text.lines() {
                if line.contains("MachineGuid") {
                    if let Some(val) = line.split_whitespace().last() {
                        raw = val.trim().to_string();
                    }
                }
            }
        }
    }

    if raw.is_empty() {
        raw = std::env::var("COMPUTERNAME")
            .or_else(|_| std::env::var("HOSTNAME"))
            .unwrap_or_else(|_| "QUICKSLIP-PC".to_string());
    }

    let mut hasher = Sha256::new();
    hasher.update(format!("quickslip-hw-v1:{raw}").as_bytes());
    let digest = hex::encode(hasher.finalize());
    format!("WIN-{}", digest[..12].to_uppercase())
}

fn get_pc_name() -> String {
    std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .unwrap_or_else(|_| "WINDOWS-PC".to_string())
        .trim()
        .to_string()
}

fn compute_pc_seal(license_key: &str, bound_device_id: &str, created_at: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(
        format!(
            "quickslip-seal-v2:{}:{}:{}",
            license_key.trim().to_uppercase(),
            bound_device_id.trim(),
            created_at.trim()
        )
        .as_bytes(),
    );
    hex::encode(hasher.finalize())
}

fn verify_or_init_pc_seal(conn: &Connection, shop: &Shop) -> Result<(), String> {
    if shop.license_key == "QS-DEMO-SANDBOX" {
        return Ok(());
    }
    let current_hw = get_hardware_device_id();
    if shop.bound_device_id != current_hw {
        return Err(format!(
            "License Mismatch: This shop ({}) is hardware-locked to device {}, not this PC ({}).",
            shop.shop_name, shop.bound_device_id, current_hw
        ));
    }
    let seal_key = format!("pc_seal_{}", shop.id);
    let expected = compute_pc_seal(&shop.license_key, &shop.bound_device_id, &shop.created_at);
    let stored: Option<String> = conn
        .query_row(
            "SELECT value FROM app_settings WHERE key = ?1",
            [&seal_key],
            |r| r.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;

    match stored {
        Some(existing) if existing == expected => Ok(()),
        Some(_) => Err("Security Seal Verification Failed: This database appears copied or altered from another machine.".to_string()),
        None => {
            let _ = conn.execute(
                "INSERT INTO app_settings (key, value) VALUES (?1, ?2)
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                params![seal_key, expected],
            );
            Ok(())
        }
    }
}

fn hash_secret(secret: &str, existing_salt: Option<&str>) -> String {
    let salt = match existing_salt {
        Some(s) => s.to_string(),
        None => {
            let mut bytes = [0u8; 12];
            rand::thread_rng().fill_bytes(&mut bytes);
            hex::encode(bytes)
        }
    };
    let mut hasher = Sha256::new();
    hasher.update(format!("{salt}:{secret}").as_bytes());
    let hash = hex::encode(hasher.finalize());
    format!("{salt}${hash}")
}

fn verify_secret(secret: &str, stored: &str) -> bool {
    let Some((salt, _)) = stored.split_once('$') else {
        return false;
    };
    hash_secret(secret, Some(salt)) == stored
}

// ======================================================
// SERIALIZABLE MODELS (camelCase for React UI)
// ======================================================
#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Shop {
    pub id: i64,
    pub shop_code: String,
    pub license_key: String,
    pub bound_device_id: String,
    pub shop_name: String,
    pub owner_name: String,
    pub phone: String,
    pub phone2: String,
    pub address: String,
    pub gst_number: String,
    pub upi_id: String,
    pub tagline: String,
    pub receipt_footer: String,
    pub bill_prefix: String,
    pub default_paper_size: String,
    pub logo: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SafeUser {
    pub id: i64,
    pub shop_id: i64,
    pub username: String,
    pub display_name: String,
    pub role: String,
    pub is_active: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthResponse {
    pub shop: Shop,
    pub user: SafeUser,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Product {
    pub id: i64,
    pub shop_id: i64,
    pub name: String,
    pub category: String,
    pub sku: String,
    pub unit: String,
    pub default_price: f64,
    pub gst_rate: f64,
    pub stock: Option<f64>,
    pub low_stock_threshold: f64,
    pub is_active: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct BillItem {
    pub id: Option<i64>,
    pub product_id: Option<i64>,
    pub name: String,
    pub unit: String,
    pub price: f64,
    pub quantity: f64,
    pub amount: f64,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Bill {
    pub id: i64,
    pub shop_id: i64,
    pub bill_number: i64,
    pub bill_code: String,
    pub bill_date: String,
    pub bill_time: String,
    pub customer_name: String,
    pub customer_phone: String,
    pub items: Vec<BillItem>,
    pub subtotal: f64,
    pub discount: f64,
    pub discount_type: String,
    pub tax: f64,
    pub tax_amount: f64,
    pub total: f64,
    pub advance_paid: f64,
    pub balance_due: f64,
    pub payment_method: String,
    pub status: String,
    pub created_by: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct HeldBill {
    pub id: i64,
    pub shop_id: i64,
    pub label: String,
    pub customer_name: String,
    pub customer_phone: String,
    pub items: Vec<BillItem>,
    pub discount: f64,
    pub discount_type: String,
    pub tax: f64,
    pub advance_paid: String,
    pub payment_method: String,
    pub created_at: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageInfo {
    pub db_path: String,
    pub backup_dir: String,
    pub backup_count: usize,
    pub device_id: String,
    pub pc_name: String,
}

// ======================================================
// HELPERS
// ======================================================
fn map_shop_row(row: &rusqlite::Row) -> rusqlite::Result<Shop> {
    Ok(Shop {
        id: row.get(0)?,
        shop_code: row.get(1)?,
        license_key: row.get(2)?,
        bound_device_id: row.get(3)?,
        shop_name: row.get(4)?,
        owner_name: row.get(5)?,
        phone: row.get(6)?,
        phone2: row.get(7)?,
        address: row.get(8)?,
        gst_number: row.get(9)?,
        upi_id: row.get(10)?,
        tagline: row.get(11)?,
        receipt_footer: row.get(12)?,
        bill_prefix: row.get(13)?,
        default_paper_size: row.get(14)?,
        logo: row.get(15)?,
        created_at: row.get(16)?,
        updated_at: row.get(17)?,
    })
}

fn fetch_shop_by_id(conn: &Connection, shop_id: i64) -> Result<Shop, String> {
    conn.query_row(
        "SELECT id, shop_code, license_key, bound_device_id, shop_name, owner_name, phone, phone2,
                address, gst_number, upi_id, tagline, receipt_footer, bill_prefix,
                default_paper_size, logo, created_at, updated_at
         FROM shops WHERE id = ?1",
        [shop_id],
        map_shop_row,
    )
    .map_err(|_| "Shop not found".to_string())
}

fn map_user_row(row: &rusqlite::Row) -> rusqlite::Result<SafeUser> {
    Ok(SafeUser {
        id: row.get(0)?,
        shop_id: row.get(1)?,
        username: row.get(2)?,
        display_name: row.get(3)?,
        role: row.get(4)?,
        is_active: row.get::<_, i64>(5)? != 0,
        created_at: row.get(6)?,
        updated_at: row.get(7)?,
    })
}

// ======================================================
// DEVICE & SHOP / AUTH COMMANDS
// ======================================================
#[tauri::command]
pub fn get_storage_info(state: State<AppState>) -> StorageInfo {
    let backup_count = fs::read_dir(&state.backup_dir)
        .map(|d| {
            d.filter_map(|e| e.ok())
                .filter(|e| e.path().extension().and_then(|s| s.to_str()) == Some("db"))
                .count()
        })
        .unwrap_or(0);

    StorageInfo {
        db_path: state.db_path.to_string_lossy().to_string(),
        backup_dir: state.backup_dir.to_string_lossy().to_string(),
        backup_count,
        device_id: get_hardware_device_id(),
        pc_name: get_pc_name(),
    }
}

#[tauri::command]
pub fn get_shops_summary(state: State<AppState>) -> Result<Vec<Shop>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, shop_code, license_key, bound_device_id, shop_name, owner_name, phone, phone2,
                    address, gst_number, upi_id, tagline, receipt_footer, bill_prefix,
                    default_paper_size, logo, created_at, updated_at
             FROM shops ORDER BY id ASC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], map_shop_row)
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[tauri::command]
pub fn get_shop_by_id(state: State<AppState>, shop_id: i64) -> Result<Shop, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let shop = fetch_shop_by_id(&conn, shop_id)?;
    verify_or_init_pc_seal(&conn, &shop)?;
    Ok(shop)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateShopInput {
    pub license_key: String,
    pub shop_name: String,
    pub owner_name: String,
    pub phone: String,
    pub address: String,
    pub gst_number: Option<String>,
    pub upi_id: Option<String>,
    pub username: String,
    pub password: String,
    pub pin: Option<String>,
    pub server_url: Option<String>,
    pub skip_server_activation: Option<bool>,
}

#[tauri::command]
pub async fn create_shop_and_admin(
    state: State<'_, AppState>,
    input: CreateShopInput,
) -> Result<AuthResponse, String> {
    let clean_license = input.license_key.trim().to_uppercase();
    if clean_license.is_empty() {
        return Err("A valid QuickSlip License ID is required.".to_string());
    }
    let clean_username = input.username.trim().to_lowercase();
    if clean_username.is_empty() || input.password.len() < 4 {
        return Err("Username and password (min 4 chars) are required.".to_string());
    }

    let device_id = get_hardware_device_id();
    let suffix = format!("{}", Local::now().timestamp_millis());
    let shop_code = format!("QS{}", &suffix[suffix.len().saturating_sub(6)..]);

    // Pre-check local DB before hitting server
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let real_shops_count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM shops WHERE license_key != 'QS-DEMO-SANDBOX'",
                [],
                |r| r.get(0),
            )
            .unwrap_or(0);
        if !input.skip_server_activation.unwrap_or(false) && real_shops_count >= 1 {
            return Err("This QuickSlip Desktop installation already has 1 active licensed shop. Each License ID & installation supports 1 shop only.".to_string());
        }

        let dup_user: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM users WHERE LOWER(username) = ?1",
                [&clean_username],
                |r| r.get(0),
            )
            .unwrap_or(0);
        if dup_user > 0 {
            return Err("Username already exists. Please choose another username.".to_string());
        }
    }

    // Call QuickSlip License Server to bind 1 License ID = 1 Windows Device + 1 Shop
    if !input.skip_server_activation.unwrap_or(false) {
        let server_url = input
            .server_url
            .as_deref()
            .unwrap_or(DEFAULT_LICENSE_SERVER)
            .trim_end_matches('/');
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(12))
            .build()
            .map_err(|e| format!("HTTP client error: {e}"))?;

        let resp = client
            .post(format!("{server_url}/api/license/activate"))
            .json(&serde_json::json!({
                "licenseKey": clean_license,
                "deviceId": device_id,
                "pcName": get_pc_name(),
                "shopCode": shop_code,
                "shopName": input.shop_name.trim(),
            }))
            .send()
            .await
            .map_err(|_| {
                "Cannot reach QuickSlip License Server to verify License ID. Ensure internet / license server is running.".to_string()
            })?;

        let status = resp.status();
        let body: serde_json::Value = resp.json().await.unwrap_or_default();
        if !status.is_success() || body.get("valid").and_then(|v| v.as_bool()) != Some(true) {
            let msg = body
                .get("message")
                .and_then(|v| v.as_str())
                .unwrap_or("License activation rejected by server.");
            return Err(msg.to_string());
        }
    }

    let now = Local::now().to_rfc3339();
    let pass_hash = hash_secret(&input.password, None);
    let pin_hash = hash_secret(input.pin.as_deref().unwrap_or("1234"), None);

    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    tx.execute(
        "INSERT INTO shops (
            shop_code, license_key, bound_device_id, shop_name, owner_name, phone, phone2,
            address, gst_number, upi_id, tagline, receipt_footer, bill_prefix,
            default_paper_size, logo, created_at, updated_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, '', ?7, ?8, ?9, ?10, ?11, 'QS', '80mm', '', ?12, ?12)",
        params![
            shop_code,
            clean_license,
            device_id,
            input.shop_name.trim(),
            input.owner_name.trim(),
            input.phone.trim(),
            input.address.trim(),
            input.gst_number.unwrap_or_default().trim().to_uppercase(),
            input.upi_id.unwrap_or_default().trim().to_string(),
            "Quality Products • Fast Service",
            "Thank you for shopping! Visit again.",
            now
        ],
    )
    .map_err(|e| format!("Failed to create shop: {e}"))?;

    let shop_id = tx.last_insert_rowid();

    tx.execute(
        "INSERT INTO users (shop_id, username, display_name, password_hash, pin_hash, role, is_active, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, 'admin', 1, ?6, ?6)",
        params![
            shop_id,
            clean_username,
            input.owner_name.trim(),
            pass_hash,
            pin_hash,
            now
        ],
    )
    .map_err(|e| format!("Failed to create admin user: {e}"))?;

    let user_id = tx.last_insert_rowid();
    tx.commit().map_err(|e| e.to_string())?;

    let shop = fetch_shop_by_id(&conn, shop_id)?;
    let _ = verify_or_init_pc_seal(&conn, &shop);
    let user = conn
        .query_row(
            "SELECT id, shop_id, username, display_name, role, is_active, created_at, updated_at FROM users WHERE id = ?1",
            [user_id],
            map_user_row,
        )
        .map_err(|e| e.to_string())?;

    ensure_daily_backup(&conn, &state.backup_dir);
    Ok(AuthResponse { shop, user })
}

#[tauri::command]
pub fn login_user(
    state: State<AppState>,
    username: String,
    password: String,
) -> Result<AuthResponse, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let clean = username.trim().to_lowercase();

    let row: Option<(SafeUser, String)> = conn
        .query_row(
            "SELECT id, shop_id, username, display_name, role, is_active, created_at, updated_at, password_hash
             FROM users WHERE LOWER(username) = ?1",
            [&clean],
            |r| {
                let user = map_user_row(r)?;
                let hash: String = r.get(8)?;
                Ok((user, hash))
            },
        )
        .optional()
        .map_err(|e| e.to_string())?;

    let Some((user, pass_hash)) = row else {
        return Err("Invalid username or password.".to_string());
    };

    if !user.is_active {
        return Err("This staff account is disabled.".to_string());
    }
    if !verify_secret(&password, &pass_hash) {
        return Err("Invalid username or password.".to_string());
    }

    let shop = fetch_shop_by_id(&conn, user.shop_id)?;
    verify_or_init_pc_seal(&conn, &shop)?;

    Ok(AuthResponse { shop, user })
}

#[tauri::command]
pub fn verify_quick_pin(state: State<AppState>, user_id: i64, pin: String) -> Result<bool, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let row: Option<(String, i64)> = conn
        .query_row(
            "SELECT pin_hash, is_active FROM users WHERE id = ?1",
            [user_id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()
        .map_err(|e| e.to_string())?;

    let Some((pin_hash, active)) = row else {
        return Ok(false);
    };
    if active == 0 {
        return Ok(false);
    }
    Ok(verify_secret(&pin, &pin_hash))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateShopInput {
    pub shop_name: String,
    pub owner_name: String,
    pub phone: String,
    pub phone2: Option<String>,
    pub address: String,
    pub gst_number: Option<String>,
    pub upi_id: Option<String>,
    pub tagline: Option<String>,
    pub receipt_footer: Option<String>,
    pub bill_prefix: Option<String>,
    pub default_paper_size: Option<String>,
    pub logo: Option<String>,
}

#[tauri::command]
pub fn update_shop_settings(
    state: State<AppState>,
    shop_id: i64,
    updates: UpdateShopInput,
) -> Result<Shop, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let now = Local::now().to_rfc3339();
    conn.execute(
        "UPDATE shops SET
            shop_name = ?1, owner_name = ?2, phone = ?3, phone2 = ?4, address = ?5,
            gst_number = ?6, upi_id = ?7, tagline = ?8, receipt_footer = ?9,
            bill_prefix = ?10, default_paper_size = ?11, logo = ?12, updated_at = ?13
         WHERE id = ?14",
        params![
            updates.shop_name.trim(),
            updates.owner_name.trim(),
            updates.phone.trim(),
            updates.phone2.unwrap_or_default().trim().to_string(),
            updates.address.trim(),
            updates.gst_number.unwrap_or_default().trim().to_uppercase(),
            updates.upi_id.unwrap_or_default().trim().to_string(),
            updates.tagline.unwrap_or_default().trim().to_string(),
            updates.receipt_footer.unwrap_or_default().trim().to_string(),
            updates.bill_prefix.unwrap_or_else(|| "QS".to_string()).trim().to_uppercase(),
            updates.default_paper_size.unwrap_or_else(|| "80mm".to_string()),
            updates.logo.unwrap_or_default(),
            now,
            shop_id
        ],
    )
    .map_err(|e| format!("Failed to update shop: {e}"))?;
    fetch_shop_by_id(&conn, shop_id)
}

// ======================================================
// STAFF COMMANDS
// ======================================================
#[tauri::command]
pub fn get_staff_by_shop(state: State<AppState>, shop_id: i64) -> Result<Vec<SafeUser>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, shop_id, username, display_name, role, is_active, created_at, updated_at
             FROM users WHERE shop_id = ?1 ORDER BY id ASC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([shop_id], map_user_row)
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[tauri::command]
pub fn create_staff_account(
    state: State<AppState>,
    shop_id: i64,
    username: String,
    display_name: String,
    password: String,
    pin: Option<String>,
) -> Result<SafeUser, String> {
    let clean = username.trim().to_lowercase();
    if clean.is_empty() || password.len() < 4 {
        return Err("Username and password (min 4 chars) are required.".to_string());
    }
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let exists: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM users WHERE LOWER(username) = ?1",
            [&clean],
            |r| r.get(0),
        )
        .unwrap_or(0);
    if exists > 0 {
        return Err("Username already exists.".to_string());
    }

    let now = Local::now().to_rfc3339();
    let pass_hash = hash_secret(&password, None);
    let pin_hash = hash_secret(pin.as_deref().unwrap_or("1234"), None);
    let name = if display_name.trim().is_empty() {
        clean.clone()
    } else {
        display_name.trim().to_string()
    };

    conn.execute(
        "INSERT INTO users (shop_id, username, display_name, password_hash, pin_hash, role, is_active, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, 'staff', 1, ?6, ?6)",
        params![shop_id, clean, name, pass_hash, pin_hash, now],
    )
    .map_err(|e| format!("Failed to create staff: {e}"))?;

    let id = conn.last_insert_rowid();
    conn.query_row(
        "SELECT id, shop_id, username, display_name, role, is_active, created_at, updated_at FROM users WHERE id = ?1",
        [id],
        map_user_row,
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn toggle_staff_active(
    state: State<AppState>,
    user_id: i64,
    is_active: bool,
) -> Result<SafeUser, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let role: String = conn
        .query_row("SELECT role FROM users WHERE id = ?1", [user_id], |r| r.get(0))
        .map_err(|_| "User not found.".to_string())?;
    if role == "admin" && !is_active {
        return Err("Shop Admin owner account cannot be disabled.".to_string());
    }
    let now = Local::now().to_rfc3339();
    conn.execute(
        "UPDATE users SET is_active = ?1, updated_at = ?2 WHERE id = ?3",
        params![if is_active { 1 } else { 0 }, now, user_id],
    )
    .map_err(|e| e.to_string())?;
    conn.query_row(
        "SELECT id, shop_id, username, display_name, role, is_active, created_at, updated_at FROM users WHERE id = ?1",
        [user_id],
        map_user_row,
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn verify_admin_password(
    state: State<AppState>,
    shop_id: i64,
    password: String,
) -> Result<bool, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT password_hash FROM users WHERE shop_id = ?1 AND role = 'admin' AND is_active = 1",
        )
        .map_err(|e| e.to_string())?;
    let hashes = stmt
        .query_map([shop_id], |r| r.get::<_, String>(0))
        .map_err(|e| e.to_string())?;
    for h in hashes {
        if let Ok(pass_hash) = h {
            if verify_secret(&password, &pass_hash) {
                return Ok(true);
            }
        }
    }
    Ok(false)
}

// ======================================================
// PRODUCTS COMMANDS
// ======================================================
fn map_product_row(row: &rusqlite::Row) -> rusqlite::Result<Product> {
    Ok(Product {
        id: row.get(0)?,
        shop_id: row.get(1)?,
        name: row.get(2)?,
        category: row.get(3)?,
        sku: row.get(4)?,
        unit: row.get(5)?,
        default_price: row.get(6)?,
        gst_rate: row.get(7)?,
        stock: row.get(8)?,
        low_stock_threshold: row.get(9)?,
        is_active: row.get::<_, i64>(10)? != 0,
        created_at: row.get(11)?,
        updated_at: row.get(12)?,
    })
}

#[tauri::command]
pub fn get_products_by_shop(state: State<AppState>, shop_id: i64) -> Result<Vec<Product>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, shop_id, name, category, sku, unit, default_price, gst_rate, stock,
                    low_stock_threshold, is_active, created_at, updated_at
             FROM products WHERE shop_id = ?1 AND is_active = 1 ORDER BY id DESC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([shop_id], map_product_row)
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveProductInput {
    pub id: Option<i64>,
    pub name: String,
    pub category: Option<String>,
    pub sku: Option<String>,
    pub unit: Option<String>,
    pub default_price: Option<f64>,
    pub gst_rate: Option<f64>,
    pub stock: Option<f64>,
    pub low_stock_threshold: Option<f64>,
}

#[tauri::command]
pub fn save_product(
    state: State<AppState>,
    shop_id: i64,
    product: SaveProductInput,
) -> Result<Product, String> {
    let clean_name = product.name.trim().to_string();
    if clean_name.is_empty() {
        return Err("Product name is required.".to_string());
    }
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let dup: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM products
             WHERE shop_id = ?1 AND is_active = 1 AND LOWER(name) = LOWER(?2) AND (?3 IS NULL OR id != ?3)",
            params![shop_id, clean_name, product.id],
            |r| r.get(0),
        )
        .unwrap_or(0);
    if dup > 0 {
        return Err(format!("\"{clean_name}\" already exists in products."));
    }

    let now = Local::now().to_rfc3339();
    let category = product
        .category
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "General".to_string());
    let sku = product.sku.unwrap_or_default().trim().to_string();
    let unit = product
        .unit
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "piece".to_string());
    let default_price = product.default_price.unwrap_or(0.0);
    let gst_rate = product.gst_rate.unwrap_or(0.0);
    let low_thresh = product.low_stock_threshold.unwrap_or(5.0);

    let id = if let Some(pid) = product.id {
        conn.execute(
            "UPDATE products SET
                name = ?1, category = ?2, sku = ?3, unit = ?4, default_price = ?5,
                gst_rate = ?6, stock = ?7, low_stock_threshold = ?8, updated_at = ?9
             WHERE id = ?10 AND shop_id = ?11",
            params![
                clean_name,
                category.trim(),
                sku,
                unit.trim(),
                default_price,
                gst_rate,
                product.stock,
                low_thresh,
                now,
                pid,
                shop_id
            ],
        )
        .map_err(|e| e.to_string())?;
        pid
    } else {
        conn.execute(
            "INSERT INTO products (
                shop_id, name, category, sku, unit, default_price, gst_rate,
                stock, low_stock_threshold, is_active, created_at, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 1, ?10, ?10)",
            params![
                shop_id,
                clean_name,
                category.trim(),
                sku,
                unit.trim(),
                default_price,
                gst_rate,
                product.stock,
                low_thresh,
                now
            ],
        )
        .map_err(|e| e.to_string())?;
        conn.last_insert_rowid()
    };

    conn.query_row(
        "SELECT id, shop_id, name, category, sku, unit, default_price, gst_rate, stock,
                low_stock_threshold, is_active, created_at, updated_at
         FROM products WHERE id = ?1",
        [id],
        map_product_row,
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_product(state: State<AppState>, product_id: i64) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let now = Local::now().to_rfc3339();
    conn.execute(
        "UPDATE products SET is_active = 0, updated_at = ?1 WHERE id = ?2",
        params![now, product_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BulkImportResult {
    pub added: usize,
    pub skipped: usize,
}

#[tauri::command]
pub fn bulk_import_products(
    state: State<AppState>,
    shop_id: i64,
    rows: Vec<SaveProductInput>,
) -> Result<BulkImportResult, String> {
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    let now = Local::now().to_rfc3339();
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let mut existing = std::collections::HashSet::new();
    {
        let mut stmt = tx
            .prepare("SELECT LOWER(name) FROM products WHERE shop_id = ?1 AND is_active = 1")
            .map_err(|e| e.to_string())?;
        let names = stmt
            .query_map([shop_id], |r| r.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        for n in names.flatten() {
            existing.insert(n);
        }
    }

    let mut added = 0;
    let mut skipped = 0;
    for row in rows {
        let name = row.name.trim().to_string();
        if name.is_empty() || existing.contains(&name.to_lowercase()) {
            skipped += 1;
            continue;
        }
        existing.insert(name.to_lowercase());
        tx.execute(
            "INSERT INTO products (
                shop_id, name, category, sku, unit, default_price, gst_rate,
                stock, low_stock_threshold, is_active, created_at, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 5, 1, ?9, ?9)",
            params![
                shop_id,
                name,
                row.category.unwrap_or_else(|| "General".to_string()).trim().to_string(),
                row.sku.unwrap_or_default().trim().to_string(),
                row.unit.unwrap_or_else(|| "piece".to_string()).trim().to_string(),
                row.default_price.unwrap_or(0.0),
                row.gst_rate.unwrap_or(0.0),
                row.stock,
                now
            ],
        )
        .map_err(|e| e.to_string())?;
        added += 1;
    }

    tx.commit().map_err(|e| e.to_string())?;
    Ok(BulkImportResult { added, skipped })
}

// ======================================================
// BILLS + HELD BILLS + ATOMIC TRANSACTIONS
// ======================================================
#[tauri::command]
pub fn get_next_bill_number(state: State<AppState>, shop_id: i64) -> Result<i64, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let today = Local::now().format("%Y-%m-%d").to_string();
    let last: Option<i64> = conn
        .query_row(
            "SELECT MAX(bill_number) FROM bills WHERE shop_id = ?1 AND bill_date = ?2",
            params![shop_id, today],
            |r| r.get(0),
        )
        .unwrap_or(None);
    Ok(last.unwrap_or(0) + 1)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateBillItemInput {
    pub product_id: Option<i64>,
    pub name: String,
    pub unit: Option<String>,
    pub price: f64,
    pub quantity: f64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateBillInput {
    pub customer_name: Option<String>,
    pub customer_phone: Option<String>,
    pub items: Vec<CreateBillItemInput>,
    pub discount: Option<f64>,
    pub discount_type: Option<String>,
    pub tax: Option<f64>,
    pub advance_paid: Option<f64>,
    pub payment_method: Option<String>,
    pub created_by: Option<String>,
}

#[tauri::command]
pub fn create_bill_record(
    state: State<AppState>,
    shop_id: i64,
    shop_prefix: Option<String>,
    payload: CreateBillInput,
) -> Result<Bill, String> {
    if payload.items.is_empty() {
        return Err("Add at least one item to bill.".to_string());
    }

    let today = Local::now().format("%Y-%m-%d").to_string();
    let time_str = Local::now().format("%I:%M %p").to_string();
    let now = Local::now().to_rfc3339();
    let prefix = shop_prefix.unwrap_or_else(|| "QS".to_string());
    let short_date = today.replace('-', "");
    let date_code = &short_date[2.min(short_date.len())..];

    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let last_num: Option<i64> = tx
        .query_row(
            "SELECT MAX(bill_number) FROM bills WHERE shop_id = ?1 AND bill_date = ?2",
            params![shop_id, today],
            |r| r.get(0),
        )
        .unwrap_or(None);
    let bill_number = last_num.unwrap_or(0) + 1;
    let bill_code = format!("{prefix}-{date_code}-{bill_number:03}");

    let mut subtotal = 0.0;
    let mut formatted_items = Vec::new();
    for item in payload.items {
        let amt = (item.price * item.quantity * 100.0).round() / 100.0;
        subtotal += amt;
        formatted_items.push(BillItem {
            id: None,
            product_id: item.product_id,
            name: item.name.trim().to_string(),
            unit: item.unit.unwrap_or_else(|| "piece".to_string()),
            price: item.price,
            quantity: item.quantity,
            amount: amt,
        });
    }
    subtotal = (subtotal * 100.0).round() / 100.0;

    let discount_raw = payload.discount.unwrap_or(0.0).max(0.0);
    let discount_type = if payload.discount_type.as_deref() == Some("percent") {
        "percent".to_string()
    } else {
        "flat".to_string()
    };
    let discount_amount = if discount_type == "percent" {
        (subtotal * discount_raw / 100.0).min(subtotal)
    } else {
        discount_raw.min(subtotal)
    };
    let discount_amount = (discount_amount * 100.0).round() / 100.0;

    let taxable = (subtotal - discount_amount).max(0.0);
    let tax = payload.tax.unwrap_or(0.0).max(0.0);
    let tax_amount = ((taxable * tax / 100.0) * 100.0).round() / 100.0;
    let total = ((taxable + tax_amount) * 100.0).round() / 100.0;

    let payment_method = payload.payment_method.unwrap_or_else(|| "cash".to_string());
    let advance_paid = match payload.advance_paid {
        Some(val) => val.max(0.0).min(total),
        None => {
            if payment_method == "credit" {
                0.0
            } else {
                total
            }
        }
    };
    let advance_paid = (advance_paid * 100.0).round() / 100.0;
    let balance_due = ((total - advance_paid).max(0.0) * 100.0).round() / 100.0;

    let cust_name = payload.customer_name.unwrap_or_default().trim().to_string();
    let cust_phone = payload.customer_phone.unwrap_or_default().trim().to_string();
    let created_by = payload.created_by.unwrap_or_else(|| "admin".to_string());

    tx.execute(
        "INSERT INTO bills (
            shop_id, bill_number, bill_code, bill_date, bill_time, customer_name, customer_phone,
            subtotal, discount, discount_type, tax, tax_amount, total, advance_paid, balance_due,
            payment_method, status, created_by, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, 'completed', ?17, ?18, ?18)",
        params![
            shop_id,
            bill_number,
            bill_code,
            today,
            time_str,
            cust_name,
            cust_phone,
            subtotal,
            discount_amount,
            discount_type,
            tax,
            tax_amount,
            total,
            advance_paid,
            balance_due,
            payment_method,
            created_by,
            now
        ],
    )
    .map_err(|e| format!("Failed to save bill: {e}"))?;

    let bill_id = tx.last_insert_rowid();

    for item in &mut formatted_items {
        tx.execute(
            "INSERT INTO bill_items (bill_id, product_id, name, unit, price, quantity, amount)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                bill_id,
                item.product_id,
                item.name,
                item.unit,
                item.price,
                item.quantity,
                item.amount
            ],
        )
        .map_err(|e| e.to_string())?;
        item.id = Some(tx.last_insert_rowid());

        if let Some(pid) = item.product_id {
            tx.execute(
                "UPDATE products
                 SET stock = MAX(0, stock - ?1), updated_at = ?2
                 WHERE id = ?3 AND stock IS NOT NULL",
                params![item.quantity, now, pid],
            )
            .map_err(|e| e.to_string())?;
        }
    }

    tx.commit().map_err(|e| e.to_string())?;

    Ok(Bill {
        id: bill_id,
        shop_id,
        bill_number,
        bill_code,
        bill_date: today,
        bill_time: time_str,
        customer_name: cust_name,
        customer_phone: cust_phone,
        items: formatted_items,
        subtotal,
        discount: discount_amount,
        discount_type,
        tax,
        tax_amount,
        total,
        advance_paid,
        balance_due,
        payment_method,
        status: "completed".to_string(),
        created_by,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn get_bills_by_shop(state: State<AppState>, shop_id: i64) -> Result<Vec<Bill>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;

    // Single batch query for items (zero N+1!)
    let mut items_map: HashMap<i64, Vec<BillItem>> = HashMap::new();
    {
        let mut item_stmt = conn
            .prepare(
                "SELECT bi.id, bi.bill_id, bi.product_id, bi.name, bi.unit, bi.price, bi.quantity, bi.amount
                 FROM bill_items bi
                 INNER JOIN bills b ON b.id = bi.bill_id
                 WHERE b.shop_id = ?1
                 ORDER BY bi.id ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = item_stmt
            .query_map([shop_id], |r| {
                let bill_id: i64 = r.get(1)?;
                Ok((
                    bill_id,
                    BillItem {
                        id: Some(r.get(0)?),
                        product_id: r.get(2)?,
                        name: r.get(3)?,
                        unit: r.get(4)?,
                        price: r.get(5)?,
                        quantity: r.get(6)?,
                        amount: r.get(7)?,
                    },
                ))
            })
            .map_err(|e| e.to_string())?;
        for pair in rows.flatten() {
            items_map.entry(pair.0).or_default().push(pair.1);
        }
    }

    let mut stmt = conn
        .prepare(
            "SELECT id, shop_id, bill_number, bill_code, bill_date, bill_time, customer_name,
                    customer_phone, subtotal, discount, discount_type, tax, tax_amount, total,
                    advance_paid, balance_due, payment_method, status, created_by, created_at, updated_at
             FROM bills WHERE shop_id = ?1 ORDER BY id DESC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([shop_id], |r| {
            let id: i64 = r.get(0)?;
            Ok(Bill {
                id,
                shop_id: r.get(1)?,
                bill_number: r.get(2)?,
                bill_code: r.get(3)?,
                bill_date: r.get(4)?,
                bill_time: r.get(5)?,
                customer_name: r.get(6)?,
                customer_phone: r.get(7)?,
                items: items_map.remove(&id).unwrap_or_default(),
                subtotal: r.get(8)?,
                discount: r.get(9)?,
                discount_type: r.get(10)?,
                tax: r.get(11)?,
                tax_amount: r.get(12)?,
                total: r.get(13)?,
                advance_paid: r.get(14)?,
                balance_due: r.get(15)?,
                payment_method: r.get(16)?,
                status: r.get(17)?,
                created_by: r.get(18)?,
                created_at: r.get(19)?,
                updated_at: r.get(20)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut bills = Vec::new();
    for r in rows {
        bills.push(r.map_err(|e| e.to_string())?);
    }
    Ok(bills)
}

#[tauri::command]
pub fn settle_bill_balance(state: State<AppState>, bill_id: i64) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let now = Local::now().to_rfc3339();
    conn.execute(
        "UPDATE bills SET advance_paid = total, balance_due = 0, updated_at = ?1 WHERE id = ?2",
        params![now, bill_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn void_bill_record(state: State<AppState>, bill_id: i64) -> Result<(), String> {
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    let now = Local::now().to_rfc3339();

    let status: Option<String> = tx
        .query_row("SELECT status FROM bills WHERE id = ?1", [bill_id], |r| r.get(0))
        .optional()
        .map_err(|e| e.to_string())?;

    if status.as_deref() == Some("void") {
        return Ok(());
    }

    let mut items_to_restore: Vec<(i64, f64)> = Vec::new();
    {
        let mut stmt = tx
            .prepare("SELECT product_id, quantity FROM bill_items WHERE bill_id = ?1 AND product_id IS NOT NULL")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([bill_id], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, f64>(1)?)))
            .map_err(|e| e.to_string())?;
        for pair in rows.flatten() {
            items_to_restore.push(pair);
        }
    }

    for (pid, qty) in items_to_restore {
        tx.execute(
            "UPDATE products SET stock = stock + ?1, updated_at = ?2 WHERE id = ?3 AND stock IS NOT NULL",
            params![qty, now, pid],
        )
        .map_err(|e| e.to_string())?;
    }

    tx.execute(
        "UPDATE bills SET status = 'void', updated_at = ?1 WHERE id = ?2",
        params![now, bill_id],
    )
    .map_err(|e| e.to_string())?;

    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

// Held Bills
#[tauri::command]
pub fn get_held_bills_by_shop(state: State<AppState>, shop_id: i64) -> Result<Vec<HeldBill>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, shop_id, label, customer_name, customer_phone, items_json,
                    discount, discount_type, tax, advance_paid, payment_method, created_at
             FROM held_bills WHERE shop_id = ?1 ORDER BY id DESC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([shop_id], |r| {
            let json: String = r.get(5)?;
            let items: Vec<BillItem> = serde_json::from_str(&json).unwrap_or_default();
            Ok(HeldBill {
                id: r.get(0)?,
                shop_id: r.get(1)?,
                label: r.get(2)?,
                customer_name: r.get(3)?,
                customer_phone: r.get(4)?,
                items,
                discount: r.get(6)?,
                discount_type: r.get(7)?,
                tax: r.get(8)?,
                advance_paid: r.get(9)?,
                payment_method: r.get(10)?,
                created_at: r.get(11)?,
            })
        })
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HeldBillInput {
    pub customer_name: Option<String>,
    pub customer_phone: Option<String>,
    pub items: Vec<BillItem>,
    pub discount: Option<f64>,
    pub discount_type: Option<String>,
    pub tax: Option<f64>,
    pub advance_paid: Option<String>,
    pub payment_method: Option<String>,
}

#[tauri::command]
pub fn save_held_bill(
    state: State<AppState>,
    shop_id: i64,
    draft: HeldBillInput,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let cname = draft.customer_name.unwrap_or_default();
    let label = if cname.trim().is_empty() {
        format!("Hold {}", Local::now().format("%I:%M %p"))
    } else {
        cname.trim().to_string()
    };
    let items_json = serde_json::to_string(&draft.items).unwrap_or_else(|_| "[]".to_string());
    let now = Local::now().to_rfc3339();
    conn.execute(
        "INSERT INTO held_bills (
            shop_id, label, customer_name, customer_phone, items_json,
            discount, discount_type, tax, advance_paid, payment_method, created_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
        params![
            shop_id,
            label,
            cname,
            draft.customer_phone.unwrap_or_default(),
            items_json,
            draft.discount.unwrap_or(0.0),
            draft.discount_type.unwrap_or_else(|| "flat".to_string()),
            draft.tax.unwrap_or(0.0),
            draft.advance_paid.unwrap_or_default(),
            draft.payment_method.unwrap_or_else(|| "cash".to_string()),
            now
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_held_bill(state: State<AppState>, held_id: i64) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM held_bills WHERE id = ?1", [held_id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

// ======================================================
// FAST SQL-AGGREGATED REPORTS
// ======================================================
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TopProductRow {
    pub name: String,
    pub qty: f64,
    pub revenue: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DailySeriesRow {
    pub date: String,
    pub amount: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SalesReportSummary {
    pub total_bills: i64,
    pub total_sales: f64,
    pub avg_bill: f64,
    pub total_discount: f64,
    pub total_tax: f64,
    pub total_due: f64,
    pub cash_total: f64,
    pub upi_total: f64,
    pub card_total: f64,
    pub credit_total: f64,
    pub top_products: Vec<TopProductRow>,
    pub daily_series: Vec<DailySeriesRow>,
}

#[tauri::command]
pub fn get_sales_report(
    state: State<AppState>,
    shop_id: i64,
    start_date: Option<String>,
    end_date: Option<String>,
) -> Result<SalesReportSummary, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let sdate = start_date.filter(|s| !s.is_empty());
    let edate = end_date.filter(|s| !s.is_empty());

    let (total_bills, total_sales, total_discount, total_tax, total_due, cash_total, upi_total, card_total, credit_total): (
        i64,
        f64,
        f64,
        f64,
        f64,
        f64,
        f64,
        f64,
        f64,
    ) = conn
        .query_row(
            "SELECT
                COUNT(*),
                COALESCE(SUM(total), 0),
                COALESCE(SUM(discount), 0),
                COALESCE(SUM(tax_amount), 0),
                COALESCE(SUM(balance_due), 0),
                COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN total ELSE 0 END), 0),
                COALESCE(SUM(CASE WHEN payment_method = 'upi' THEN total ELSE 0 END), 0),
                COALESCE(SUM(CASE WHEN payment_method = 'card' THEN total ELSE 0 END), 0),
                COALESCE(SUM(CASE WHEN payment_method = 'credit' THEN total ELSE 0 END), 0)
             FROM bills
             WHERE shop_id = ?1 AND status != 'void'
               AND (?2 IS NULL OR bill_date >= ?2)
               AND (?3 IS NULL OR bill_date <= ?3)",
            params![shop_id, sdate, edate],
            |r| {
                Ok((
                    r.get(0)?,
                    r.get(1)?,
                    r.get(2)?,
                    r.get(3)?,
                    r.get(4)?,
                    r.get(5)?,
                    r.get(6)?,
                    r.get(7)?,
                    r.get(8)?,
                ))
            },
        )
        .map_err(|e| e.to_string())?;

    let mut top_stmt = conn
        .prepare(
            "SELECT bi.name, COALESCE(SUM(bi.quantity), 0) AS qty, COALESCE(SUM(bi.amount), 0) AS rev
             FROM bill_items bi
             INNER JOIN bills b ON b.id = bi.bill_id
             WHERE b.shop_id = ?1 AND b.status != 'void'
               AND (?2 IS NULL OR b.bill_date >= ?2)
               AND (?3 IS NULL OR b.bill_date <= ?3)
             GROUP BY bi.name
             ORDER BY rev DESC
             LIMIT 6",
        )
        .map_err(|e| e.to_string())?;
    let top_products = top_stmt
        .query_map(params![shop_id, sdate, edate], |r| {
            Ok(TopProductRow {
                name: r.get(0)?,
                qty: r.get(1)?,
                revenue: r.get(2)?,
            })
        })
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();

    let mut daily_stmt = conn
        .prepare(
            "SELECT bill_date, COALESCE(SUM(total), 0)
             FROM bills
             WHERE shop_id = ?1 AND status != 'void'
               AND (?2 IS NULL OR bill_date >= ?2)
               AND (?3 IS NULL OR bill_date <= ?3)
             GROUP BY bill_date
             ORDER BY bill_date DESC
             LIMIT 10",
        )
        .map_err(|e| e.to_string())?;
    let mut daily_series: Vec<DailySeriesRow> = daily_stmt
        .query_map(params![shop_id, sdate, edate], |r| {
            Ok(DailySeriesRow {
                date: r.get(0)?,
                amount: r.get(1)?,
            })
        })
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();
    daily_series.reverse();

    Ok(SalesReportSummary {
        total_bills,
        total_sales,
        avg_bill: if total_bills > 0 {
            total_sales / (total_bills as f64)
        } else {
            0.0
        },
        total_discount,
        total_tax,
        total_due,
        cash_total,
        upi_total,
        card_total,
        credit_total,
        top_products,
        daily_series,
    })
}

// ======================================================
// DISK BACKUP & RESTORE + DEMO SANDBOX
// ======================================================
#[tauri::command]
pub fn backup_database_to_path(state: State<AppState>, dest_path: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut dst = Connection::open(Path::new(&dest_path))
        .map_err(|e| format!("Unable to open backup destination: {e}"))?;
    let backup = Backup::new(&conn, &mut dst).map_err(|e| e.to_string())?;
    backup
        .run_to_completion(100, Duration::from_millis(10), None)
        .map_err(|e| format!("Backup failed: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn restore_database_from_path(
    state: State<AppState>,
    source_path: String,
) -> Result<(), String> {
    let src = open_and_configure(Path::new(&source_path))
        .map_err(|_| "Selected file is not a valid QuickSlip SQLite database.".to_string())?;
    let has_shops: i64 = src
        .query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='shops'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);
    if has_shops == 0 {
        return Err("Invalid QuickSlip database file (missing shops table).".to_string());
    }

    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    {
        let backup = Backup::new(&src, &mut conn).map_err(|e| e.to_string())?;
        backup
            .run_to_completion(100, Duration::from_millis(10), None)
            .map_err(|e| format!("Restore failed: {e}"))?;
    }
    run_migrations(&conn)?;
    Ok(())
}

#[tauri::command]
pub async fn seed_demo_workspace(state: State<'_, AppState>) -> Result<AuthResponse, String> {
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let existing: Option<(Shop, SafeUser)> = conn
            .query_row(
                "SELECT s.id, s.shop_code, s.license_key, s.bound_device_id, s.shop_name, s.owner_name,
                        s.phone, s.phone2, s.address, s.gst_number, s.upi_id, s.tagline, s.receipt_footer,
                        s.bill_prefix, s.default_paper_size, s.logo, s.created_at, s.updated_at,
                        u.id, u.shop_id, u.username, u.display_name, u.role, u.is_active, u.created_at, u.updated_at
                 FROM shops s
                 INNER JOIN users u ON u.shop_id = s.id AND u.role = 'admin'
                 WHERE s.license_key = 'QS-DEMO-SANDBOX'
                 LIMIT 1",
                [],
                |r| {
                    let shop = map_shop_row(r)?;
                    let user = SafeUser {
                        id: r.get(18)?,
                        shop_id: r.get(19)?,
                        username: r.get(20)?,
                        display_name: r.get(21)?,
                        role: r.get(22)?,
                        is_active: r.get::<_, i64>(23)? != 0,
                        created_at: r.get(24)?,
                        updated_at: r.get(25)?,
                    };
                    Ok((shop, user))
                },
            )
            .optional()
            .map_err(|e| e.to_string())?;

        if let Some((shop, user)) = existing {
            return Ok(AuthResponse { shop, user });
        }
    }

    let auth = create_shop_and_admin(
        state.clone(),
        CreateShopInput {
            license_key: "QS-DEMO-SANDBOX".to_string(),
            shop_name: "Kaveri Fresh Mart (Demo)".to_string(),
            owner_name: "QuickSlip Demo Owner".to_string(),
            phone: "9876543210".to_string(),
            address: "42, Anna Salai, Chennai - 600002".to_string(),
            gst_number: Some("33AAACQ1234F1Z5".to_string()),
            upi_id: Some("kaverimart@okaxis".to_string()),
            username: "demo_admin".to_string(),
            password: "demo1234".to_string(),
            pin: Some("1234".to_string()),
            server_url: None,
            skip_server_activation: Some(true),
        },
    )
    .await?;

    let samples = vec![
        ("Ponni Boiled Rice 5kg", "Groceries", "GR001", "pack", 360.0, 0.0, Some(40.0)),
        ("Idly Dosa Batter 1kg", "Fresh", "FR002", "pack", 65.0, 0.0, Some(25.0)),
        ("Filter Coffee Powder 250g", "Beverages", "BV003", "pack", 145.0, 5.0, Some(18.0)),
        ("Cold Pressed Gingelly Oil 1L", "Oils", "OL004", "litre", 410.0, 5.0, Some(12.0)),
        ("Aavin Milk 500ml", "Dairy", "DR005", "pack", 30.0, 0.0, Some(50.0)),
        ("Toor Dal Premium 1kg", "Groceries", "GR006", "kg", 175.0, 0.0, Some(30.0)),
    ];

    for (name, cat, sku, unit, price, gst, stock) in samples {
        let _ = save_product(
            state.clone(),
            auth.shop.id,
            SaveProductInput {
                id: None,
                name: name.to_string(),
                category: Some(cat.to_string()),
                sku: Some(sku.to_string()),
                unit: Some(unit.to_string()),
                default_price: Some(price),
                gst_rate: Some(gst),
                stock,
                low_stock_threshold: Some(5.0),
            },
        );
    }

    Ok(auth)
}

// ======================================================
// WHATSAPP EXTERNAL OPENER, PDF CLIPBOARD & PREFERENCES
// ======================================================
#[tauri::command]
pub fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("https://")
        || trimmed.starts_with("http://")
        || trimmed.starts_with("whatsapp://"))
    {
        return Err("Unsupported URL scheme.".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        let escaped = trimmed.replace('\'', "''");
        let mut cmd = Command::new("powershell");
        cmd.args([
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            &format!("Start-Process '{escaped}'"),
        ]);
        cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
        cmd.spawn()
            .map_err(|e| format!("Failed to open external app: {e}"))?;
        return Ok(());
    }

    #[cfg(not(target_os = "windows"))]
    {
        Err("External URL opener is configured for Windows.".to_string())
    }
}

#[tauri::command]
pub fn save_and_copy_bill_pdf(
    app: AppHandle,
    state: State<AppState>,
    filename: String,
    pdf_base64: String,
) -> Result<String, String> {
    let clean_name: String = filename
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' {
                c
            } else {
                '_'
            }
        })
        .collect();
    let final_name = if clean_name.to_lowercase().ends_with(".pdf") {
        clean_name
    } else {
        format!("{clean_name}.pdf")
    };

    let clean_b64 = pdf_base64
        .split(',')
        .last()
        .unwrap_or(&pdf_base64)
        .trim();
    let pdf_bytes = STANDARD
        .decode(clean_b64)
        .map_err(|e| format!("Invalid PDF data: {e}"))?;

    let base_dir = app
        .path()
        .document_dir()
        .unwrap_or_else(|_| {
            state
                .db_path
                .parent()
                .map(|p| p.to_path_buf())
                .unwrap_or_else(|| std::path::PathBuf::from("."))
        });
    let bills_dir = base_dir.join("QuickSlip-Bills");
    fs::create_dir_all(&bills_dir)
        .map_err(|e| format!("Unable to create QuickSlip-Bills folder: {e}"))?;

    let pdf_path = bills_dir.join(&final_name);
    fs::write(&pdf_path, &pdf_bytes).map_err(|e| format!("Failed to save PDF file: {e}"))?;
    let path_str = pdf_path.to_string_lossy().to_string();

    #[cfg(target_os = "windows")]
    {
        let escaped = path_str.replace('\'', "''");
        let mut cmd = Command::new("powershell");
        cmd.args([
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            &format!("Set-Clipboard -LiteralPath '{escaped}'"),
        ]);
        cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
        let output = cmd
            .output()
            .map_err(|e| format!("Clipboard command failed: {e}"))?;
        if !output.status.success() {
            let err_msg = String::from_utf8_lossy(&output.stderr);
            return Err(format!("Saved PDF to {path_str}, but clipboard copy failed: {err_msg}"));
        }
    }

    Ok(path_str)
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct AppPreferences {
    pub theme: String,
    pub auto_open_whatsapp: bool,
    pub auto_open_receipt: bool,
    pub default_gst: f64,
    pub pos_beep: bool,
}

impl Default for AppPreferences {
    fn default() -> Self {
        Self {
            theme: "light".to_string(),
            auto_open_whatsapp: true,
            auto_open_receipt: true,
            default_gst: 0.0,
            pos_beep: true,
        }
    }
}

#[tauri::command]
pub fn get_app_preferences(state: State<AppState>) -> Result<AppPreferences, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let raw: Option<String> = conn
        .query_row(
            "SELECT value FROM app_settings WHERE key = 'preferences'",
            [],
            |r| r.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;

    if let Some(json) = raw {
        if let Ok(parsed) = serde_json::from_str::<AppPreferences>(&json) {
            return Ok(parsed);
        }
    }
    Ok(AppPreferences::default())
}

#[tauri::command]
pub fn save_app_preferences(
    state: State<AppState>,
    prefs: AppPreferences,
) -> Result<AppPreferences, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let json = serde_json::to_string(&prefs).map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO app_settings (key, value) VALUES ('preferences', ?1)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![json],
    )
    .map_err(|e| e.to_string())?;
    Ok(prefs)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LoginHint {
    pub username: String,
    pub display_name: String,
    pub role: String,
    pub shop_name: String,
}

#[tauri::command]
pub fn get_login_hints(state: State<AppState>) -> Result<Vec<LoginHint>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT u.username, u.display_name, u.role, s.shop_name
             FROM users u
             INNER JOIN shops s ON s.id = u.shop_id
             WHERE u.is_active = 1
             ORDER BY u.id ASC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |r| {
            Ok(LoginHint {
                username: r.get(0)?,
                display_name: r.get(1)?,
                role: r.get(2)?,
                shop_name: r.get(3)?,
            })
        })
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    for r in rows {
        out.push(r.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryResult {
    pub username: String,
    pub shop_name: String,
    pub reset_applied: bool,
}

#[tauri::command]
pub fn recover_admin_account(
    state: State<AppState>,
    license_key: String,
    phone: String,
    new_password: Option<String>,
    new_pin: Option<String>,
) -> Result<RecoveryResult, String> {
    let clean_key = license_key.trim().to_uppercase();
    let input_digits: String = phone.chars().filter(|c| c.is_ascii_digit()).collect();
    let input_last10 = if input_digits.len() > 10 {
        input_digits[input_digits.len() - 10..].to_string()
    } else {
        input_digits
    };

    if clean_key.is_empty() || input_last10.len() < 10 {
        return Err("Enter your License ID and 10-digit registered mobile number.".to_string());
    }

    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let shop_row: Option<(i64, String, String)> = conn
        .query_row(
            "SELECT id, shop_name, phone FROM shops WHERE UPPER(license_key) = ?1 LIMIT 1",
            [&clean_key],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .optional()
        .map_err(|e| e.to_string())?;

    let Some((shop_id, shop_name, stored_phone)) = shop_row else {
        return Err("License ID not found on this PC.".to_string());
    };

    let stored_digits: String = stored_phone.chars().filter(|c| c.is_ascii_digit()).collect();
    let stored_last10 = if stored_digits.len() > 10 {
        stored_digits[stored_digits.len() - 10..].to_string()
    } else {
        stored_digits
    };

    if stored_last10 != input_last10 {
        return Err("Mobile number does not match this shop's registered phone.".to_string());
    }

    let admin_row: Option<(i64, String)> = conn
        .query_row(
            "SELECT id, username FROM users WHERE shop_id = ?1 AND role = 'admin' ORDER BY id ASC LIMIT 1",
            [shop_id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()
        .map_err(|e| e.to_string())?;

    let Some((admin_id, username)) = admin_row else {
        return Err("Admin account not found for this shop.".to_string());
    };

    let mut reset_applied = false;
    if let Some(pass) = new_password.filter(|p| !p.trim().is_empty()) {
        if pass.len() < 4 {
            return Err("New password must be at least 4 characters.".to_string());
        }
        let now = Local::now().to_rfc3339();
        let pass_hash = hash_secret(&pass, None);
        if let Some(pin) = new_pin.filter(|p| p.trim().len() == 4) {
            let pin_hash = hash_secret(pin.trim(), None);
            conn.execute(
                "UPDATE users SET password_hash = ?1, pin_hash = ?2, updated_at = ?3 WHERE id = ?4",
                params![pass_hash, pin_hash, now, admin_id],
            )
            .map_err(|e| e.to_string())?;
        } else {
            conn.execute(
                "UPDATE users SET password_hash = ?1, updated_at = ?2 WHERE id = ?3",
                params![pass_hash, now, admin_id],
            )
            .map_err(|e| e.to_string())?;
        }
        reset_applied = true;
    }

    Ok(RecoveryResult {
        username,
        shop_name,
        reset_applied,
    })
}

#[tauri::command]
pub fn reset_staff_credentials(
    state: State<AppState>,
    user_id: i64,
    new_password: String,
    new_pin: Option<String>,
) -> Result<(), String> {
    if new_password.len() < 4 {
        return Err("New password must be at least 4 characters.".to_string());
    }
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let now = Local::now().to_rfc3339();
    let pass_hash = hash_secret(&new_password, None);
    if let Some(pin) = new_pin.filter(|p| p.trim().len() == 4) {
        let pin_hash = hash_secret(pin.trim(), None);
        conn.execute(
            "UPDATE users SET password_hash = ?1, pin_hash = ?2, updated_at = ?3 WHERE id = ?4",
            params![pass_hash, pin_hash, now, user_id],
        )
        .map_err(|e| e.to_string())?;
    } else {
        conn.execute(
            "UPDATE users SET password_hash = ?1, updated_at = ?2 WHERE id = ?3",
            params![pass_hash, now, user_id],
        )
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn open_bills_folder(app: AppHandle, state: State<AppState>) -> Result<(), String> {
    let base_dir = app.path().document_dir().unwrap_or_else(|_| {
        state
            .db_path
            .parent()
            .map(|p| p.to_path_buf())
            .unwrap_or_else(|| std::path::PathBuf::from("."))
    });
    let bills_dir = base_dir.join("QuickSlip-Bills");
    fs::create_dir_all(&bills_dir)
        .map_err(|e| format!("Unable to access QuickSlip-Bills folder: {e}"))?;

    #[cfg(target_os = "windows")]
    {
        let dir_str = bills_dir.to_string_lossy().to_string();
        Command::new("explorer")
            .arg(&dir_str)
            .spawn()
            .map_err(|e| format!("Failed to open folder: {e}"))?;
        return Ok(());
    }

    #[cfg(not(target_os = "windows"))]
    {
        Err("Open folder is configured for Windows.".to_string())
    }
}

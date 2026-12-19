use chrono::Local;
use rusqlite::{backup::Backup, Connection};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;

pub struct AppState {
    pub db: Mutex<Connection>,
    pub db_path: PathBuf,
    pub backup_dir: PathBuf,
}

pub fn init_database(app_data_dir: &Path) -> Result<AppState, String> {
    fs::create_dir_all(app_data_dir).map_err(|e| format!("Failed to create app data dir: {e}"))?;
    let backup_dir = app_data_dir.join("backups");
    fs::create_dir_all(&backup_dir).map_err(|e| format!("Failed to create backup dir: {e}"))?;

    let db_path = app_data_dir.join("quickslip.db");
    let conn = open_and_configure(&db_path)?;
    run_migrations(&conn)?;
    ensure_daily_backup(&conn, &backup_dir);

    Ok(AppState {
        db: Mutex::new(conn),
        db_path,
        backup_dir,
    })
}

pub fn open_and_configure(db_path: &Path) -> Result<Connection, String> {
    let conn = Connection::open(db_path).map_err(|e| format!("Failed to open SQLite DB: {e}"))?;
    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = FULL;
        PRAGMA foreign_keys = ON;
        PRAGMA busy_timeout = 5000;
        ",
    )
    .map_err(|e| format!("Failed to configure SQLite pragmas: {e}"))?;
    Ok(conn)
}

pub fn run_migrations(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS shops (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            shop_code TEXT NOT NULL UNIQUE,
            license_key TEXT NOT NULL UNIQUE,
            bound_device_id TEXT NOT NULL,
            shop_name TEXT NOT NULL,
            owner_name TEXT NOT NULL,
            phone TEXT NOT NULL,
            phone2 TEXT NOT NULL DEFAULT '',
            address TEXT NOT NULL,
            gst_number TEXT NOT NULL DEFAULT '',
            upi_id TEXT NOT NULL DEFAULT '',
            tagline TEXT NOT NULL DEFAULT '',
            receipt_footer TEXT NOT NULL DEFAULT '',
            bill_prefix TEXT NOT NULL DEFAULT 'QS',
            default_paper_size TEXT NOT NULL DEFAULT '80mm',
            logo TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            shop_id INTEGER NOT NULL,
            username TEXT NOT NULL UNIQUE,
            display_name TEXT NOT NULL DEFAULT '',
            password_hash TEXT NOT NULL,
            pin_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK (role IN ('admin', 'staff')),
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            shop_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'General',
            sku TEXT NOT NULL DEFAULT '',
            unit TEXT NOT NULL DEFAULT 'piece',
            default_price REAL NOT NULL DEFAULT 0,
            gst_rate REAL NOT NULL DEFAULT 0,
            stock REAL DEFAULT NULL,
            low_stock_threshold REAL NOT NULL DEFAULT 5,
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS bills (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            shop_id INTEGER NOT NULL,
            bill_number INTEGER NOT NULL,
            bill_code TEXT NOT NULL,
            bill_date TEXT NOT NULL,
            bill_time TEXT NOT NULL,
            customer_name TEXT NOT NULL DEFAULT '',
            customer_phone TEXT NOT NULL DEFAULT '',
            subtotal REAL NOT NULL DEFAULT 0,
            discount REAL NOT NULL DEFAULT 0,
            discount_type TEXT NOT NULL DEFAULT 'flat',
            tax REAL NOT NULL DEFAULT 0,
            tax_amount REAL NOT NULL DEFAULT 0,
            total REAL NOT NULL DEFAULT 0,
            advance_paid REAL NOT NULL DEFAULT 0,
            balance_due REAL NOT NULL DEFAULT 0,
            payment_method TEXT NOT NULL DEFAULT 'cash'
                CHECK (payment_method IN ('cash', 'upi', 'card', 'credit')),
            status TEXT NOT NULL DEFAULT 'completed'
                CHECK (status IN ('completed', 'void')),
            created_by TEXT NOT NULL DEFAULT 'admin',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
            UNIQUE (shop_id, bill_date, bill_number)
        );

        CREATE TABLE IF NOT EXISTS bill_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            bill_id INTEGER NOT NULL,
            product_id INTEGER DEFAULT NULL,
            name TEXT NOT NULL,
            unit TEXT NOT NULL DEFAULT 'piece',
            price REAL NOT NULL DEFAULT 0,
            quantity REAL NOT NULL,
            amount REAL NOT NULL DEFAULT 0,
            FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS held_bills (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            shop_id INTEGER NOT NULL,
            label TEXT NOT NULL,
            customer_name TEXT NOT NULL DEFAULT '',
            customer_phone TEXT NOT NULL DEFAULT '',
            items_json TEXT NOT NULL DEFAULT '[]',
            discount REAL NOT NULL DEFAULT 0,
            discount_type TEXT NOT NULL DEFAULT 'flat',
            tax REAL NOT NULL DEFAULT 0,
            advance_paid TEXT NOT NULL DEFAULT '',
            payment_method TEXT NOT NULL DEFAULT 'cash',
            created_at TEXT NOT NULL,
            FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS app_settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_users_shop ON users(shop_id);
        CREATE INDEX IF NOT EXISTS idx_products_shop ON products(shop_id, is_active);
        CREATE INDEX IF NOT EXISTS idx_bills_shop_date ON bills(shop_id, bill_date DESC);
        CREATE INDEX IF NOT EXISTS idx_bill_items_bill ON bill_items(bill_id);
        CREATE INDEX IF NOT EXISTS idx_held_bills_shop ON held_bills(shop_id);
        ",
    )
    .map_err(|e| format!("Database schema migration failed: {e}"))?;
    Ok(())
}

/// Hot online SQLite backup once per calendar day, keeping the last 14 backups
pub fn ensure_daily_backup(conn: &Connection, backup_dir: &Path) {
    let today = Local::now().format("%Y-%m-%d").to_string();
    let target = backup_dir.join(format!("quickslip-{today}.db"));
    if target.exists() {
        return;
    }

    if let Ok(mut dst) = Connection::open(&target) {
        if let Ok(backup) = Backup::new(conn, &mut dst) {
            let _ = backup.run_to_completion(100, Duration::from_millis(10), None);
        }
    }

    // Rotate old backups beyond 14 files
    if let Ok(entries) = fs::read_dir(backup_dir) {
        let mut files: Vec<PathBuf> = entries
            .filter_map(|e| e.ok().map(|x| x.path()))
            .filter(|p| p.extension().and_then(|s| s.to_str()) == Some("db"))
            .collect();
        files.sort();
        if files.len() > 14 {
            for old in files.iter().take(files.len() - 14) {
                let _ = fs::remove_file(old);
            }
        }
    }
}

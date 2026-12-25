mod commands;
mod db;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_local_data_dir()
                .map_err(|e| format!("Could not resolve app local data dir: {e}"))?;
            let state = db::init_database(&app_data_dir)?;
            app.manage(state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_storage_info,
            commands::get_shops_summary,
            commands::get_shop_by_id,
            commands::create_shop_and_admin,
            commands::login_user,
            commands::verify_quick_pin,
            commands::update_shop_settings,
            commands::get_staff_by_shop,
            commands::create_staff_account,
            commands::toggle_staff_active,
            commands::verify_admin_password,
            commands::get_products_by_shop,
            commands::save_product,
            commands::delete_product,
            commands::bulk_import_products,
            commands::get_next_bill_number,
            commands::create_bill_record,
            commands::get_bills_by_shop,
            commands::settle_bill_balance,
            commands::void_bill_record,
            commands::get_held_bills_by_shop,
            commands::save_held_bill,
            commands::delete_held_bill,
            commands::get_sales_report,
            commands::backup_database_to_path,
            commands::restore_database_from_path,
            commands::seed_demo_workspace,
            commands::open_external_url,
            commands::save_and_copy_bill_pdf,
            commands::get_app_preferences,
            commands::save_app_preferences,
            commands::get_login_hints,
            commands::recover_admin_account,
            commands::reset_staff_credentials,
            commands::open_bills_folder,
        ])
        .run(tauri::generate_context!())
        .expect("error while running QuickSlip Desktop");
}

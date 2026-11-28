use tauri::Manager;

/// Open the Muse web app in its own window inside the shell.
/// The operator signs in manually in that window; the session
/// stays in the webview and is never read by this application.
#[tauri::command]
fn open_muse(app: tauri::AppHandle) -> Result<(), String> {
    if app.get_webview_window("muse").is_some() {
        return Ok(());
    }
    let url: tauri::Url = "https://muse.ai".parse().map_err(|e| format!("{e}"))?;
    tauri::WebviewWindowBuilder::new(&app, "muse", tauri::WebviewUrl::External(url))
        .title("Muse")
        .inner_size(1100.0, 800.0)
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![open_muse])
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the application");
}

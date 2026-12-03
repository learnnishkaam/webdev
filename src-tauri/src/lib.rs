use serde::Serialize;
use tauri_plugin_updater::UpdaterExt;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ChannelUpdateInfo {
  version: String,
  body: Option<String>,
  channel: String,
}

fn channel_endpoint(channel: &str) -> Result<tauri::Url, String> {
  let raw = if channel == "beta" {
    "https://github.com/learnnishkaam/webdev/releases/download/beta/latest.json"
  } else {
    "https://github.com/learnnishkaam/webdev/releases/latest/download/latest.json"
  };

  raw.parse().map_err(|e| format!("{e}"))
}

#[tauri::command]
async fn check_channel_update(
  app: tauri::AppHandle,
  channel: String,
) -> Result<Option<ChannelUpdateInfo>, String> {
  let endpoint = channel_endpoint(&channel)?;
  let updater = app
    .updater_builder()
    .endpoints(vec![endpoint])
    .map_err(|e| e.to_string())?
    .build()
    .map_err(|e| e.to_string())?;

  match updater.check().await.map_err(|e| e.to_string())? {
    Some(update) => Ok(Some(ChannelUpdateInfo {
      version: update.version.clone(),
      body: update.body.clone(),
      channel,
    })),
    None => Ok(None),
  }
}

#[tauri::command]
async fn install_channel_update(app: tauri::AppHandle, channel: String) -> Result<(), String> {
  let endpoint = channel_endpoint(&channel)?;
  let updater = app
    .updater_builder()
    .endpoints(vec![endpoint])
    .map_err(|e| e.to_string())?
    .build()
    .map_err(|e| e.to_string())?;

  if let Some(update) = updater.check().await.map_err(|e| e.to_string())? {
    update
      .download_and_install(|_, _| {}, || {})
      .await
      .map_err(|e| e.to_string())?;
    app.restart();
  }

  Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_updater::Builder::new().build())
    .plugin(tauri_plugin_process::init())
    .invoke_handler(tauri::generate_handler![
      check_channel_update,
      install_channel_update
    ])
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
    .expect("error while building tauri application");
}

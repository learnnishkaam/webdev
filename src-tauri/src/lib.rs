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

fn build_channel_updater(
  app: &tauri::AppHandle,
  channel: &str,
) -> Result<tauri_plugin_updater::Updater, String> {
  let endpoint = channel_endpoint(channel)?;
  let mut builder = app
    .updater_builder()
    .endpoints(vec![endpoint])
    .map_err(|e| e.to_string())?;

  if channel == "beta" {
    builder = builder.version_comparator(|current, update| {
      let remote = &update.version;
      if remote > &current {
        return true;
      }
      // Allow 1.0.0 base builds (without prerelease suffix) to detect 1.0.0-beta.X releases
      current.pre.is_empty()
        && !remote.pre.is_empty()
        && remote.major == current.major
        && remote.minor == current.minor
        && remote.patch == current.patch
    });
  }

  builder.build().map_err(|e| e.to_string())
}

#[tauri::command]
async fn check_channel_update(
  app: tauri::AppHandle,
  channel: String,
) -> Result<Option<ChannelUpdateInfo>, String> {
  let updater = build_channel_updater(&app, &channel)?;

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
  let updater = build_channel_updater(&app, &channel)?;

  if let Some(update) = updater.check().await.map_err(|e| e.to_string())? {
    update
      .download_and_install(|_, _| {}, || {})
      .await
      .map_err(|e| e.to_string())?;
    app.restart();
  }

  Ok(())
}

#[tauri::command]
fn play_ui_sound(effect: String) {
  #[cfg(target_os = "linux")]
  {
    let bytes: &[u8] = match effect.as_str() {
      "click" => include_bytes!("../../public/sounds/click.ogg"),
      "tick" => include_bytes!("../../public/sounds/tick.ogg"),
      "pop" => include_bytes!("../../public/sounds/pop.ogg"),
      "success" => include_bytes!("../../public/sounds/success.ogg"),
      "error" => include_bytes!("../../public/sounds/error.ogg"),
      _ => return,
    };

    std::thread::spawn(move || {
      let dir = std::env::temp_dir().join("webdev-ui-sounds");
      let _ = std::fs::create_dir_all(&dir);
      let file_path = dir.join(format!("{effect}.ogg"));

      if !file_path.exists() {
        if std::fs::write(&file_path, bytes).is_err() {
          return;
        }
      }

      let path_str = file_path.to_string_lossy().to_string();

      for (bin, args) in [
        ("pw-play", vec![path_str.as_str()]),
        ("paplay", vec![path_str.as_str()]),
        ("ogg123", vec!["-q", path_str.as_str()]),
        ("ffplay", vec!["-nodisp", "-autoexit", "-loglevel", "quiet", path_str.as_str()]),
      ] {
        if let Ok(mut child) = std::process::Command::new(bin)
          .args(&args)
          .stdin(std::process::Stdio::null())
          .stdout(std::process::Stdio::null())
          .stderr(std::process::Stdio::null())
          .spawn()
        {
          let _ = child.wait();
          return;
        }
      }
    });
  }

  #[cfg(not(target_os = "linux"))]
  let _ = effect;
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_updater::Builder::new().build())
    .plugin(tauri_plugin_process::init())
    .invoke_handler(tauri::generate_handler![
      check_channel_update,
      install_channel_update,
      play_ui_sound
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

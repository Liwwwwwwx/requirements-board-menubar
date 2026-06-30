mod tray;

use std::time::Duration;
use tauri::{Manager, WindowEvent};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec![]),
        ))
        .setup(|app| {
            // 显式文件日志（launchd 启动的进程 stderr 不可靠）
            let log_path = std::path::PathBuf::from("/tmp/menubar-app.log");
            let _ = std::fs::write(&log_path, b"setup start\n");
            let log = |msg: &str| {
                use std::io::Write;
                if let Ok(mut f) = std::fs::OpenOptions::new().append(true).create(true).open(&log_path) {
                    let _ = writeln!(f, "{}", msg);
                }
            };
            log("[menubar] setup: autostart check start");

            let manager = app.autolaunch();
            if let Ok(false) = manager.is_enabled() {
                if let Err(e) = manager.enable() {
                    log(&format!("[menubar] autostart enable failed: {e}"));
                } else {
                    log("[menubar] autostart enabled");
                }
            } else {
                log("[menubar] autostart already enabled");
            }
            log("[menubar] setup: tray register start");

            if let Some(win) = app.get_webview_window("panel") {
                // 启动时仅隐藏窗口，不自动弹；用户点菜单栏图标才显示
                let _ = win.hide();

                // 圆角 NSWindow 配置（已尝试 objc2 msg_send + window-vibrancy，
                // 在 arm64 + x86_64 Rosetta 路径下会触发 -6 panic）。
                // 当前用 CSS backdrop-filter + transparent 模拟毛玻璃：
                // - tauri.conf.json 设 transparent: true
                // - CSS .menubar-shell 加 backdrop-filter: blur(20px)
                // - NSWindow 仍是方角，但 webview 内 14px 圆角裁切，
                //   加 CSS 背景半透明，看起来是圆角毛玻璃
                log("[menubar] using CSS backdrop-filter for vibrancy");
            }
            if let Err(e) = tray::register(app.handle()) {
                log(&format!("[menubar] tray register FAILED: {e}"));
                return Err(Box::new(e));
            }
            log("[menubar] tray register ok");
            log("[menubar] setup: done");
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() != "panel" {
                return;
            }

            match event {
                // panel 关闭 = 隐藏窗口，不退 app
                WindowEvent::CloseRequested { api, .. } => {
                    api.prevent_close();
                    let _ = window.hide();
                }
                // 点击桌面、其他窗口或切走焦点时，行为像系统菜单一样自动收起。
                WindowEvent::Focused(false) => {
                    let win = window.clone();
                    std::thread::spawn(move || {
                        std::thread::sleep(Duration::from_millis(120));
                        if matches!(win.is_focused(), Ok(false)) {
                            let _ = win.hide();
                        }
                    });
                }
                _ => {}
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

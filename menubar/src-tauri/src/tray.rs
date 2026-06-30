use tauri::{
    image::Image,
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Monitor, PhysicalPosition,
    WebviewWindow,
};

const PANEL_WIDTH: f64 = 360.0;
const PANEL_HEIGHT: f64 = 410.0;
const PANEL_RIGHT_OFFSET: f64 = 96.0;

pub fn register(app: &AppHandle) -> tauri::Result<()> {
    let menu = Menu::with_items(
        app,
        &[
            &MenuItem::with_id(app, "refresh", "立即刷新", true, None::<&str>)?,
            &MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?,
        ],
    )?;

    let icon = Image::from_bytes(include_bytes!("../icons/tray.png"))?;

    TrayIconBuilder::with_id("main")
        .icon(icon)
        .icon_as_template(true)
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "refresh" => {
                if let Some(win) = app.get_webview_window("panel") {
                    let _ = win.emit("menubar://refresh", ());
                    show_panel(app);
                }
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                position,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(win) = app.get_webview_window("panel") {
                    position_panel(&win, position);
                    toggle_panel(app, &win);
                }
            }
        })
        .build(app)?;

    Ok(())
}

/// 把 panel 定位到主显示器内、靠近 tray 图标的右下方
fn position_panel(win: &WebviewWindow, tray_pos: PhysicalPosition<f64>) {
    let scale = win.scale_factor().unwrap_or(1.0);
    let monitor = monitor_for_position(win, tray_pos)
        .or_else(|| win.current_monitor().ok().flatten())
        .or_else(|| win.primary_monitor().ok().flatten())
        .or_else(|| win.available_monitors().ok().and_then(|m| m.into_iter().next()));

    let (mon_x, mon_y, mon_w, mon_h) = match &monitor {
        Some(m) => (
            m.position().x as f64,
            m.position().y as f64,
            m.size().width as f64,
            m.size().height as f64,
        ),
        None => (0.0, 0.0, 1920.0, 1080.0),
    };

    let mon_x_log = mon_x / scale;
    let mon_y_log = mon_y / scale;
    let mon_w_log = mon_w / scale;
    let mon_h_log = mon_h / scale;
    let tray_x_log = tray_pos.x / scale;
    let tray_y_log = tray_pos.y / scale;
    let margin = 8.0;

    let mut x = tray_x_log - PANEL_WIDTH + PANEL_RIGHT_OFFSET;
    let mut y = tray_y_log + 8.0;
    if x < mon_x_log + margin {
        x = mon_x_log + margin;
    }
    if x + PANEL_WIDTH > mon_x_log + mon_w_log - margin {
        x = (mon_x_log + mon_w_log - PANEL_WIDTH - margin).max(mon_x_log + margin);
    }
    if y + PANEL_HEIGHT > mon_y_log + mon_h_log - margin {
        y = (mon_y_log + mon_h_log - PANEL_HEIGHT - margin).max(mon_y_log + margin);
    }

    let _ = win.set_size(LogicalSize::new(PANEL_WIDTH, PANEL_HEIGHT));
    let _ = win.set_position(LogicalPosition::new(x, y));
}

fn monitor_for_position(
    win: &WebviewWindow,
    pos: PhysicalPosition<f64>,
) -> Option<Monitor> {
    win.available_monitors().ok()?.into_iter().find(|monitor| {
        let origin = monitor.position();
        let size = monitor.size();
        let left = origin.x as f64;
        let top = origin.y as f64;
        let right = left + size.width as f64;
        let bottom = top + size.height as f64;
        pos.x >= left && pos.x <= right && pos.y >= top && pos.y <= bottom
    })
}

/// 点击菜单栏图标：可见则隐藏，不可见则显示
fn toggle_panel(app: &AppHandle, win: &WebviewWindow) {
    match win.is_visible() {
        Ok(true) => {
            let _ = win.hide();
        }
        _ => show_panel(app),
    }
}

fn show_panel(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("panel") {
        let _ = win.show();
        let _ = win.set_always_on_top(true);
        let _ = win.set_focus();
    }
}

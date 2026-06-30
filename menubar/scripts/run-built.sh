#!/usr/bin/env bash
# run-built.sh: 跑已编译的 .app bundle
# 注意：frontendDist 是相对路径 '../dist'，所以 binary 跑时需要 src-tauri 在 cwd
# 直接跑 binary 没问题，因为 Tauri 启动会用 binary 自身嵌入的资源；
# 只有改了前端没 rebuild Rust 才会出问题。

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
MENUBAR_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
EXPECTED_ROOT="${AI_USAGE_ROOT:-$MENUBAR_DIR}"
EXPECTED_DATA_DIR="$EXPECTED_ROOT/data"
PORT="${AI_USAGE_PORT:-4316}"
BIN="$MENUBAR_DIR/src-tauri/target/debug/bundle/macos/AI 用量.app/Contents/MacOS/menubar"

if [ ! -x "$BIN" ]; then
  echo "[menubar] $BIN 不存在"
  echo "[menubar] 第一次：cd $MENUBAR_DIR && npm install && npm run tauri build -- --debug"
  exit 1
fi

# 探测后端
if ! curl -sf -o /dev/null --max-time 1 "http://127.0.0.1:$PORT/api/health"; then
  echo "[menubar] 提示：后端 $PORT 没起。面板会显示「连不上后端」。"
  echo "[menubar] 启动后端：AI_USAGE_ROOT=\"$EXPECTED_ROOT\" AI_USAGE_PORT=\"$PORT\" npm start --prefix \"$MENUBAR_DIR/backend\""
else
  HEALTH_JSON="$(curl -sf --max-time 1 "http://127.0.0.1:$PORT/api/health" || true)"
  ACTUAL_DATA_DIR="$(HEALTH_JSON="$HEALTH_JSON" node -e 'try { const x = JSON.parse(process.env.HEALTH_JSON || "{}"); process.stdout.write(x.dataDir || ""); } catch (_) {}')"
  if [ "$ACTUAL_DATA_DIR" != "$EXPECTED_DATA_DIR" ]; then
    echo "[menubar] 警告：后端数据目录不是预期目录"
    echo "[menubar] 当前：$ACTUAL_DATA_DIR"
    echo "[menubar] 预期：$EXPECTED_DATA_DIR"
    echo "[menubar] 如需修正，请重启后端：AI_USAGE_ROOT=\"$EXPECTED_ROOT\" AI_USAGE_PORT=\"$PORT\" npm start --prefix \"$MENUBAR_DIR/backend\""
  fi
fi

echo "[menubar] launching $BIN"
exec /usr/bin/arch -x86_64 "$BIN"

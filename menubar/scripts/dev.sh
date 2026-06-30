#!/usr/bin/env bash
# dev.sh 同时启动「菜单栏额度 backend (4316)」和「menubar 的 tauri dev」。

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
MENUBAR_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKEND_DIR="$MENUBAR_DIR/backend"
AI_USAGE_ROOT="${AI_USAGE_ROOT:-$MENUBAR_DIR}"
AI_USAGE_PORT="${AI_USAGE_PORT:-4316}"

if [ ! -d "$BACKEND_DIR" ]; then
  echo "[menubar] 找不到菜单栏 backend: $BACKEND_DIR"
  exit 1
fi

echo "[menubar] backend: $BACKEND_DIR"
echo "[menubar] data root: $AI_USAGE_ROOT"
echo "[menubar] starting backend ($AI_USAGE_PORT)…"
(cd "$BACKEND_DIR" && AI_USAGE_ROOT="$AI_USAGE_ROOT" AI_USAGE_PORT="$AI_USAGE_PORT" npm start) &
BACKEND_PID=$!
trap "kill $BACKEND_PID 2>/dev/null || true" EXIT INT TERM

# 等后端起来再启 tauri
for i in 1 2 3 4 5 6 7 8 9 10; do
  if curl -sf -o /dev/null --max-time 1 "http://127.0.0.1:$AI_USAGE_PORT/api/health"; then
    echo "[menubar] backend up"
    break
  fi
  sleep 0.5
done

echo "[menubar] starting tauri dev…"
cd "$MENUBAR_DIR"
npm run tauri dev

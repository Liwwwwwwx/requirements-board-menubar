#!/usr/bin/env bash
# start-all.sh: 启动正确数据目录的后端，再启动已打包菜单栏 app。

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
MENUBAR_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKEND_DIR="$MENUBAR_DIR/backend"

EXPECTED_ROOT="${AI_USAGE_ROOT:-$MENUBAR_DIR}"
EXPECTED_DATA_DIR="$EXPECTED_ROOT/data"
LOG_FILE="/tmp/requirements-board-menubar-backend.log"
PORT="${AI_USAGE_PORT:-4316}"

health_json() {
  curl -sf --max-time 1 "http://127.0.0.1:$PORT/api/health" 2>/dev/null || true
}

health_data_dir() {
  HEALTH_JSON="$1" node -e 'try { const x = JSON.parse(process.env.HEALTH_JSON || "{}"); process.stdout.write(x.dataDir || ""); } catch (_) {}'
}

HEALTH="$(health_json)"
if [ -n "$HEALTH" ]; then
  ACTUAL_DATA_DIR="$(health_data_dir "$HEALTH")"
  if [ "$ACTUAL_DATA_DIR" != "$EXPECTED_DATA_DIR" ]; then
    echo "[menubar] $PORT 已有后端，但数据目录不正确，先不自动替换。"
    echo "[menubar] 当前：$ACTUAL_DATA_DIR"
    echo "[menubar] 预期：$EXPECTED_DATA_DIR"
    echo "[menubar] 请先停止旧后端，再重跑本脚本。"
    exit 1
  fi
  echo "[menubar] backend already up: $ACTUAL_DATA_DIR"
else
  echo "[menubar] starting backend with AI_USAGE_ROOT=$EXPECTED_ROOT"
  (
    cd "$BACKEND_DIR"
    AI_USAGE_ROOT="$EXPECTED_ROOT" AI_USAGE_PORT="$PORT" npm start >"$LOG_FILE" 2>&1
  ) &

  for _ in 1 2 3 4 5 6 7 8 9 10; do
    HEALTH="$(health_json)"
    if [ -n "$HEALTH" ]; then
      ACTUAL_DATA_DIR="$(health_data_dir "$HEALTH")"
      if [ "$ACTUAL_DATA_DIR" = "$EXPECTED_DATA_DIR" ]; then
        echo "[menubar] backend up: $ACTUAL_DATA_DIR"
        break
      fi
    fi
    sleep 0.5
  done

  if [ -z "${ACTUAL_DATA_DIR:-}" ] || [ "$ACTUAL_DATA_DIR" != "$EXPECTED_DATA_DIR" ]; then
    echo "[menubar] 后端启动失败或数据目录不正确，日志：$LOG_FILE"
    exit 1
  fi
fi

exec "$SCRIPT_DIR/run-built.sh"

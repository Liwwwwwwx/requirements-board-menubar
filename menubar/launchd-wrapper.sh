#!/usr/bin/env bash
# launchd 启动时调用此 wrapper：
# 1. cd 到 src-tauri（让 frontendDist 的相对路径 '../dist' 能解析）
# 2. 跑 .app bundle 内的 menubar 二进制
set -e
WRAPPER_DIR="$(cd "$(dirname "$0")" && pwd)"
TAURI_DIR="$WRAPPER_DIR/src-tauri"
exec /usr/bin/arch -x86_64 "$TAURI_DIR/target/debug/bundle/macos/AI 用量.app/Contents/MacOS/menubar" "$@"

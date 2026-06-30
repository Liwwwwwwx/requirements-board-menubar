# AI 用量菜单栏 (macOS)

独立的 AI 额度菜单栏应用，包含 Tauri 菜单栏壳、React 面板和额度专用本地后端。

它不依赖需求看板后端，也不包含需求管理逻辑。

## 架构

- `src/`：菜单栏 React 面板，展示 Kimi / MiniMax / DeepSeek 用量。
- `src-tauri/`：Tauri 2.x macOS 菜单栏壳。
- `backend/`：额度专用本地 Express 服务，默认监听 `127.0.0.1:4316`。
- `data/`：额度账号配置和快照，本地数据，不进 Git。

菜单栏每 60s 请求：

```text
http://127.0.0.1:4316/api/ai-usage/state
```

右键菜单和面板里的“立即刷新”会请求：

```text
POST http://127.0.0.1:4316/api/ai-usage/accounts/all/sync
```

## 启动

```bash
cd menubar
npm install
(cd backend && npm install)
npm run tauri build -- --debug
./scripts/start-all.sh
```

`start-all.sh` 会先启动 `menubar/backend`，再启动已打包的菜单栏 app。

开发模式：

```bash
./scripts/dev.sh
```

## 目录

```text
menubar/
├── src/                 # 菜单栏 React 面板
├── src-tauri/           # Tauri 壳
├── backend/             # 额度专用本地后端
├── data/                # 本地账号和快照，忽略不提交
└── scripts/
```

## 退出

关闭面板只会隐藏窗口，不会退出 app。退出只能走：

- 右键菜单「退出」
- `Cmd+Q`

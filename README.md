# AI 用量菜单栏

macOS 菜单栏应用，用来查看 Kimi、MiniMax、DeepSeek 的额度和余额。

这个仓库只包含菜单栏相关代码。需求看板前后端保留在相邻的 `requirements-board/` worktree 中。

## 结构

```text
requirements-board-menubar/
├── menubar/
│   ├── src/            # 菜单栏 React 面板
│   ├── src-tauri/      # Tauri 壳
│   ├── backend/        # 额度专用本地后端
│   └── data/           # 本地账号和快照，忽略不提交
├── package.json
└── README.md
```

## 启动

首次安装：

```bash
npm install
```

打包菜单栏 app：

```bash
npm run build:tauri
```

启动菜单栏和额度后端：

```bash
npm start
```

开发模式：

```bash
npm run dev
```

## 端口和数据

- 菜单栏额度后端默认监听：`127.0.0.1:4316`
- 本地数据目录：`menubar/data/ai-usage/`
- `accounts.json` 和 `snapshots.jsonl` 不提交到 Git。

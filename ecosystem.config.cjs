module.exports = {
  apps: [
    {
      name: "ai-usage-backend",
      cwd: "/home/ubuntu/workspace/personal/requirements-board-menubar/menubar/backend",
      script: "npm",
      args: "start",
      max_memory_restart: "200M",
      env: {
        AI_USAGE_HOST: "127.0.0.1",
        AI_USAGE_PORT: "4317",
        AI_USAGE_SYNC_DISABLED: "false",
        AI_USAGE_SYNC_ON_BOOT: "false",
        AI_USAGE_SYNC_CRON: "08:00",
        AI_USAGE_SYNC_TZ: "Asia/Shanghai"
      }
    }
  ]
};
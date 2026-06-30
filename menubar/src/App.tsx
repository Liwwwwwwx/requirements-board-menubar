import { useCallback, useEffect, useMemo, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import "./App.css";

type QuotaSnapshot = {
  collectedAt?: string;
  balanceAmount?: number | null;
  quotaRemaining?: number | null;
  quotaTotal?: number | null;
  quotaUnit?: string | null;
  metrics?: any;
};

type PlanBand = {
  key: string;
  label: string;
  percent: number | null;
  resetAt: string | null;
  durationHint?: string;
};

type Account = {
  id: string;
  provider: string;
  accountName: string;
  accountType: "balance" | "token_plan" | "api";
  quotaUnit: string;
  latestSnapshot?: QuotaSnapshot | null;
  risk: "ok" | "warning" | "stale";
};

type TodayUsage = {
  day?: string;
  label?: string;
  kimiWeeklyUsed?: number | null;
  minimaxWeeklyUsed?: number | null;
  deepseekCost?: number | null;
};

type AiState = {
  ok?: boolean;
  accounts?: Account[];
  dailyUsage?: { today?: TodayUsage; rows?: any[] };
  updatedAt?: string;
};

type SyncResponse = {
  ok?: boolean;
  error?: string;
  failedAccounts?: { accountId: string; error: string }[];
  state?: AiState;
};

const PROVIDER_KEY: Record<string, keyof TodayUsage> = {
  kimi: "kimiWeeklyUsed",
  minimax: "minimaxWeeklyUsed",
  deepseek: "deepseekCost",
};

function formatNumber(value: number | null | undefined, unit?: string, digits = 2) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  const num = Number(value);
  const d = unit === "token" || unit === "quota" ? 0 : digits;
  const formatted = new Intl.NumberFormat("zh-CN", {
    maximumFractionDigits: d,
  }).format(num);
  return unit ? `${formatted} ${unit}` : formatted;
}

function formatDate(value?: string) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function formatRemaining(value?: string | null) {
  if (!value) return null;
  const target = new Date(value);
  if (Number.isNaN(target.getTime())) return null;
  const diff = target.getTime() - Date.now();
  if (diff <= 0) return "即将重置";
  const totalMinutes = Math.floor(diff / (1000 * 60));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}天${hours > 0 ? `${hours}小时` : ""}`;
  if (hours > 0) return `${hours}小时${minutes > 0 ? `${minutes}分` : ""}`;
  return `${Math.max(minutes, 1)}分`;
}

function resolveDailyUsed(today: TodayUsage | undefined, provider: string): number | null {
  if (!today) return null;
  const key = PROVIDER_KEY[provider];
  if (!key) return null;
  const v = Number((today as any)[key]);
  return Number.isFinite(v) ? v : null;
}

function todayUnitFor(provider: string) {
  if (provider === "deepseek") return "CNY";
  return "quota";
}

function planBands(account: Account): PlanBand[] {
  if (account.provider === "kimi") {
    const metrics = account.latestSnapshot?.metrics?.kimi;
    return [
      {
        key: "interval",
        label: "5h 限额",
        percent: metrics?.interval?.remainingPercent ?? null,
        resetAt: metrics?.interval?.resetTime || null,
      },
      {
        key: "weekly",
        label: "周限额",
        percent: metrics?.period?.remainingPercent ?? null,
        resetAt: metrics?.period?.resetTime || null,
      },
    ].filter((b) => b.percent !== null || b.resetAt);
  }

  if (account.provider === "minimax") {
    const metrics = account.latestSnapshot?.metrics?.minimax;
    return [
      {
        key: "interval",
        label: "5h 限额",
        percent: metrics?.interval?.remainingPercent ?? null,
        resetAt: metrics?.interval?.endTime || null,
      },
      {
        key: "weekly",
        label: "周限额",
        percent: metrics?.weekly?.remainingPercent ?? null,
        resetAt: metrics?.weekly?.endTime || null,
      },
    ].filter((b) => b.percent !== null || b.resetAt);
  }

  return [];
}

function BandRow({ band }: { band: PlanBand }) {
  const percent = typeof band.percent === "number" ? band.percent : null;
  const tone = percent !== null && percent <= 40 ? "warning" : "ok";
  const remaining = formatRemaining(band.resetAt);
  return (
    <div className={`menubar-band-chip ${tone}`}>
      <span>{band.label.replace(" 限额", "")}</span>
      <strong>{percent !== null ? `${percent}%` : "—"}</strong>
      {remaining && <small>{remaining}</small>}
    </div>
  );
}

export default function App() {
  const [state, setState] = useState<AiState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date | null>(null);

  const fetchState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("http://127.0.0.1:4316/api/ai-usage/state", {
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as AiState;
      setState(data);
      setLastRefreshedAt(new Date());
    } catch (err: any) {
      setError(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const syncAll = useCallback(async () => {
    setSyncing(true);
    setSyncError(null);
    try {
      const res = await fetch("http://127.0.0.1:4316/api/ai-usage/accounts/all/sync", {
        method: "POST",
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as SyncResponse | null;
      if (data?.state) setState(data.state);
      if (!res.ok || data?.ok === false) {
        const first = data?.failedAccounts?.[0];
        const reason = first ? `${first.accountId}: ${first.error}` : data?.error || `HTTP ${res.status}`;
        setSyncError(reason);
      }
    } catch (err: any) {
      setSyncError(err?.message || "同步失败");
    } finally {
      setSyncing(false);
      await fetchState();
    }
  }, [fetchState]);

  useEffect(() => {
    fetchState();
    const id = setInterval(fetchState, 60_000);
    const unlisten = listen("menubar://refresh", () => {
      syncAll();
    });
    return () => {
      clearInterval(id);
      unlisten.then((fn) => fn());
    };
  }, [fetchState, syncAll]);

  const accounts = state?.accounts ?? [];
  const today = state?.dailyUsage?.today;

  const order = useMemo(() => {
    const idx: Record<string, number> = { kimi: 0, minimax: 1, deepseek: 2 };
    return [...accounts].sort(
      (a, b) => (idx[a.provider] ?? 99) - (idx[b.provider] ?? 99),
    );
  }, [accounts]);

  return (
    <div className="menubar-shell">
      <header className="menubar-head">
        <div>
          <span className="menubar-eyebrow">AI 账号用量</span>
          <strong>{state?.updatedAt || "—"}</strong>
        </div>
        <button
          className="menubar-refresh"
          onClick={syncAll}
          disabled={syncing || loading}
          aria-label="立即刷新"
        >
          {syncing ? "同步中…" : "立即刷新"}
        </button>
      </header>

      {error && (
        <div className="menubar-error">
          <strong>连不上后端</strong>
          <p>{error}</p>
          <code>cd backend &amp;&amp; npm start</code>
        </div>
      )}
      {syncError && !error && (
        <div className="menubar-sync-error" title={syncError}>
          同步失败：{syncError}
        </div>
      )}

      <div className="menubar-cards">
        {order.map((account) => {
          const isBalance = account.accountType === "balance";
          const daily = resolveDailyUsed(today, account.provider);
          const bands = planBands(account);

          return (
            <article
              key={account.id}
              className={`menubar-card risk-${account.risk} ${isBalance ? "is-balance" : "is-plan"}`}
            >
              <div className="menubar-card-head">
                <span className={`menubar-dot dot-${account.provider}`} />
                <strong>{account.accountName}</strong>
                {account.risk === "warning" && <span className="menubar-pill warn">阈值告警</span>}
                {account.risk === "stale" && <span className="menubar-pill muted">需同步</span>}
                {account.risk === "ok" && (
                  <span className="menubar-card-sync">{formatDate(account.latestSnapshot?.collectedAt)}</span>
                )}
              </div>

              {isBalance ? (
                <div className="menubar-card-balance">
                  <strong>
                    {formatNumber(account.latestSnapshot?.balanceAmount ?? null, account.quotaUnit)}
                  </strong>
                  {daily !== null && (
                    <div className="menubar-card-daily">
                      <span>今日消耗</span>
                      <b>{formatNumber(daily, todayUnitFor(account.provider))}</b>
                    </div>
                  )}
                </div>
              ) : (
                <div className="menubar-card-bands">
                  {bands.length > 0 ? (
                    bands.map((band) => <BandRow key={band.key} band={band} />)
                  ) : (
                    <div className="menubar-band-empty">暂无套餐数据</div>
                  )}
                  {daily !== null && (
                    <div className="menubar-card-daily in-bands">
                      <span>今日消耗</span>
                      <b>{formatNumber(daily, todayUnitFor(account.provider))}</b>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      <footer className="menubar-foot">
        <span>
          {lastRefreshedAt
            ? `更新于 ${lastRefreshedAt.toLocaleTimeString("zh-CN")}`
            : "未拉取"}
        </span>
      </footer>
    </div>
  );
}

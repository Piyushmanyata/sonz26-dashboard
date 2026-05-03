"use client";

import { useEffect, useState } from "react";
import { Database, RefreshCw, AlertTriangle } from "lucide-react";

interface ApiStatus {
  configured: boolean;
  lastFetch?: string;
  lastResult?: {
    ok: boolean;
    source: "live" | "embedded";
    count: number;
    error?: string;
    triggers?: { fixing: number; prime: number; workhorse: number };
    fills?: { fixing: number; prime: number; workhorse: number };
    wins?: { fixing: number; prime: number; workhorse: number };
    pnl?: { fixing: number; prime: number; workhorse: number };
    diagnostics?: any;
  };
}

interface Props {
  initialStatus: ApiStatus;
}

export function LiveTapePanel({ initialStatus }: Props) {
  const [status, setStatus] = useState<ApiStatus>(initialStatus);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/tas/today");
      const json = await res.json();
      setStatus(json);
    } catch (e: any) {
      setStatus({ configured: status.configured, lastResult: { ok: false, source: "live", count: 0, error: e.message } });
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <section className="border border-ink-line/60 bg-ink-surface/40 paper-grain p-6">
      <div className="flex items-baseline justify-between mb-1">
        <h3 className="font-display italic text-paper text-xl tracking-tight">
          Live tape feed
        </h3>
        <button
          onClick={refresh}
          disabled={refreshing || !status.configured}
          className="text-[10px] uppercase tracking-[0.18em] text-paper-dim hover:text-paper transition-colors flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <RefreshCw size={11} className={refreshing ? "animate-spin" : ""} />
          {refreshing ? "Fetching" : "Refresh"}
        </button>
      </div>
      <p className="text-[12px] text-paper-mute mb-6 leading-relaxed">
        Every fetch from Hertshten gets re-analyzed by the same trigger logic that built the
        backtest. Your strategy stats refine continuously as new sessions arrive.
      </p>

      {!status.configured ? (
        <div className="flex items-start gap-4 p-5 border border-signal-amber/30 bg-signal-amber/5">
          <AlertTriangle size={20} className="text-signal-amber shrink-0 mt-0.5" />
          <div className="text-[13px] leading-relaxed">
            <p className="text-paper mb-2 font-medium">Live API not configured.</p>
            <p className="text-paper-mute">
              The Hertshten API requires a JWT token <em>and</em> Microsoft SSO session cookies
              that need 2FA-authenticated browser refresh every 24 hours. Set environment
              variables <code className="text-signal-amber font-mono text-[11px]">HERTSHTEN_API_BASE</code>,{" "}
              <code className="text-signal-amber font-mono text-[11px]">HERTSHTEN_JWT</code>, and{" "}
              <code className="text-signal-amber font-mono text-[11px]">HERTSHTEN_COOKIES</code>{" "}
              to enable. See README for the local-agent pattern.
            </p>
          </div>
        </div>
      ) : status.lastResult?.ok ? (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-6">
            <Stat label="Ticks fetched" value={status.lastResult.count.toLocaleString()} />
            <Stat label="Spread = 1t" value={`${((status.lastResult.diagnostics?.pctSpreadOne ?? 0) * 100).toFixed(1)}%`} />
            <Stat label="5-min RV" value={(status.lastResult.diagnostics?.rvFiveMin ?? 0).toFixed(2)} sub={`regime ${status.lastResult.diagnostics?.regime ?? "?"}`} />
          </div>

          <div className="grid grid-cols-3 gap-6 pt-4 border-t border-ink-line/40">
            <TriggerSummary
              name="Fixing Window"
              triggers={status.lastResult.triggers?.fixing ?? 0}
              fills={status.lastResult.fills?.fixing ?? 0}
              wins={status.lastResult.wins?.fixing ?? 0}
              pnl={status.lastResult.pnl?.fixing ?? 0}
            />
            <TriggerSummary
              name="Prime-Time"
              triggers={status.lastResult.triggers?.prime ?? 0}
              fills={status.lastResult.fills?.prime ?? 0}
              wins={status.lastResult.wins?.prime ?? 0}
              pnl={status.lastResult.pnl?.prime ?? 0}
            />
            <TriggerSummary
              name="Workhorse"
              triggers={status.lastResult.triggers?.workhorse ?? 0}
              fills={status.lastResult.fills?.workhorse ?? 0}
              wins={status.lastResult.wins?.workhorse ?? 0}
              pnl={status.lastResult.pnl?.workhorse ?? 0}
            />
          </div>

          {status.lastFetch && (
            <p className="text-[10px] text-paper-dim font-mono">
              Last fetch: {new Date(status.lastFetch).toLocaleString("en-GB")}
            </p>
          )}
        </div>
      ) : (
        <div className="flex items-start gap-4 p-5 border border-signal-red/30 bg-signal-red/5">
          <Database size={20} className="text-signal-red shrink-0 mt-0.5" />
          <div className="text-[13px] leading-relaxed">
            <p className="text-paper mb-2 font-medium">API call failed.</p>
            <p className="text-paper-mute font-mono text-[11px]">{status.lastResult?.error ?? "Unknown error"}</p>
          </div>
        </div>
      )}
    </section>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[9px] uppercase tracking-[0.18em] text-paper-dim font-mono">{label}</span>
      <span className="font-mono text-lg text-paper tabular-nums">{value}</span>
      {sub && <span className="text-[10px] text-paper-dim font-mono">{sub}</span>}
    </div>
  );
}

function TriggerSummary({ name, triggers, fills, wins, pnl }: { name: string; triggers: number; fills: number; wins: number; pnl: number }) {
  const wr = fills > 0 ? (wins / fills) * 100 : 0;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] uppercase tracking-[0.18em] text-paper-mute font-mono">{name}</span>
      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] font-mono">
        <span className="text-paper-dim">trig</span><span className="text-paper text-right">{triggers}</span>
        <span className="text-paper-dim">fills</span><span className="text-paper text-right">{fills}</span>
        <span className="text-paper-dim">wr</span><span className="text-paper text-right">{wr.toFixed(0)}%</span>
        <span className="text-paper-dim">pnl/lot</span>
        <span className={`text-right ${pnl > 0 ? "text-signal-green" : pnl < 0 ? "text-signal-red" : "text-paper"}`}>
          {pnl > 0 ? "+" : ""}{pnl.toFixed(1)}
        </span>
      </div>
    </div>
  );
}

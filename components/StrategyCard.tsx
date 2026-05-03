"use client";

import { Strategy } from "@/lib/strategies";
import { ConfidenceRing } from "./ui/ConfidenceRing";
import { StatusBadge } from "./ui/StatusBadge";
import { MetricStack } from "./ui/MetricStack";
import { fmtUSD, fmtUSD2, fmtPct1 } from "@/lib/format";
import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface Props {
  strategy: Strategy;
  status: "ACTIVE" | "PRIMED" | "DORMANT" | "DEAD_ZONE";
  reasoning: string;
  confidenceNow: number;
  index: number;
}

export function StrategyCard({ strategy: s, status, reasoning, confidenceNow, index }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <article
      className="group fade-up relative border border-ink-line/60 bg-ink-surface/40 paper-grain"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      {/* Header strip */}
      <div className="flex items-start justify-between p-6 pb-5">
        <div className="flex flex-col gap-2 flex-1 min-w-0 pr-6">
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-paper-dim">
              S{index + 1} · {s.id.toUpperCase()}
            </span>
            <StatusBadge status={status} />
          </div>
          <h2 className="font-display text-[28px] leading-[1.05] text-paper tracking-tight">
            {s.name}
          </h2>
          <p className="font-display italic text-paper-mute text-sm">
            {s.tagline}
          </p>
        </div>

        <ConfidenceRing score={confidenceNow} size={68} label="conf" />
      </div>

      {/* Headline metrics row */}
      <div className="grid grid-cols-4 gap-6 px-6 py-5 border-t border-ink-line/40">
        <MetricStack
          label="Win rate"
          value={fmtPct1(s.winRate * 100)}
          sub={`n=${s.n}`}
        />
        <MetricStack
          label="Profit factor"
          value={s.profitFactor.toFixed(2)}
          tone={s.profitFactor >= 2 ? "positive" : s.profitFactor >= 1.3 ? "default" : "negative"}
        />
        <MetricStack
          label="$ / trade"
          value={fmtUSD2(s.expectancyPerTrade, true)}
          tone="positive"
        />
        <MetricStack
          label="Sample P&L"
          value={fmtUSD(s.totalPnL, true)}
          tone="positive"
          sub={`${s.positiveSessions}/${s.totalSessions} sessions`}
        />
      </div>

      {/* Reasoning */}
      <div className="px-6 py-5 border-t border-ink-line/40 bg-ink/30">
        <p className="text-[13px] leading-relaxed text-paper-mute">
          <span className="text-paper-dim text-[10px] uppercase tracking-[0.18em] mr-2">Now</span>
          {reasoning}
        </p>
      </div>

      {/* Expandable detail */}
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-6 py-3 border-t border-ink-line/40 text-paper-dim hover:text-paper transition-colors"
      >
        <span className="text-[10px] uppercase tracking-[0.22em] font-mono">
          {open ? "Hide spec" : "Full spec"}
        </span>
        <ChevronDown
          size={14}
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="px-6 py-6 border-t border-ink-line/40 space-y-6">
          {/* Why it works */}
          <div>
            <h3 className="text-[10px] uppercase tracking-[0.22em] text-paper-dim font-mono mb-2">
              Why it works
            </h3>
            <p className="text-sm leading-relaxed text-paper-mute">{s.whyItWorks}</p>
          </div>

          {/* Confidence reasoning */}
          <div>
            <h3 className="text-[10px] uppercase tracking-[0.22em] text-paper-dim font-mono mb-2">
              Confidence — {s.confidence}/100
            </h3>
            <p className="text-sm leading-relaxed text-paper-mute">{s.confidenceReasoning}</p>
          </div>

          {/* Failure mode */}
          <div>
            <h3 className="text-[10px] uppercase tracking-[0.22em] text-signal-red font-mono mb-2">
              How it dies
            </h3>
            <p className="text-sm leading-relaxed text-paper-mute">{s.failureMode}</p>
          </div>

          {/* Spec table */}
          <div className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm pt-2 border-t border-ink-line/40">
            <SpecRow k="Trigger" v={s.triggerLogic} />
            <SpecRow k="Entry" v={s.entryRule} />
            <SpecRow k="Stop" v={`${s.stopTicks} ticks (structural, in-book)`} />
            <SpecRow k="Target" v={`${s.targetTicks} tick (single, no scale)`} />
            <SpecRow k="Time stop" v={`${s.holdSeconds}s hard`} />
            <SpecRow k="Lot count" v={`${s.lots} lots ($${(s.lots * (s.stopTicks + 1) * 17).toFixed(0)} max risk)`} />
            <SpecRow k="Avg win" v={fmtUSD2(s.avgWin, true)} />
            <SpecRow k="Avg loss" v={fmtUSD2(s.avgLoss, true)} />
            <SpecRow k="Best session" v={fmtUSD(s.bestSession, true)} />
            <SpecRow k="Worst session" v={fmtUSD(s.worstSession, true)} />
            <SpecRow k="HIGH-vol PF" v={s.byRegimeHigh.pf?.toFixed(2) ?? "—"} mono />
            <SpecRow k="LOW-vol PF" v={s.byRegimeLow.pf?.toFixed(2) ?? "—"} mono />
          </div>

          {/* Active TOD windows */}
          <div className="pt-2 border-t border-ink-line/40">
            <h3 className="text-[10px] uppercase tracking-[0.22em] text-paper-dim font-mono mb-3">
              Active windows ({s.buckets.length})
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {s.buckets.map(b => (
                <span key={b.start} className="font-mono text-[11px] px-2 py-0.5 bg-ink-line/30 text-paper-mute">
                  {b.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

function SpecRow({ k, v, mono = false }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[9px] uppercase tracking-[0.18em] text-paper-dim font-mono">{k}</span>
      <span className={`text-[12px] text-paper ${mono ? "font-mono" : ""}`}>{v}</span>
    </div>
  );
}

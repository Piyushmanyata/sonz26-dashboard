"use client";

import { Strategy } from "@/lib/strategies";
import { ConfidenceRing } from "./ui/ConfidenceRing";
import { StatusBadge } from "./ui/StatusBadge";
import { MetricStack } from "./ui/MetricStack";
import { fmtUSD, fmtUSD2, fmtPct1 } from "@/lib/format";
import { useState } from "react";
import { ChevronDown, Crown, Target, Clock, Truck, Zap } from "lucide-react";

interface Props {
  strategy: Strategy;
  status: "ACTIVE" | "PRIMED" | "DORMANT" | "DEAD_ZONE";
  reasoning: string;
  confidenceNow: number;
  index: number;
}

const ICON: Record<Strategy["id"], React.ReactNode> = {
  sniper:    <Crown size={12} />,
  prime:     <Target size={12} />,
  fixing:    <Clock size={12} />,
  workhorse: <Truck size={12} />,
  volume:    <Zap size={12} />,
};

const CATEGORY_LABEL: Record<Strategy["category"], string> = {
  rare:      "Rare",
  selective: "Selective",
  core:      "Core",
  volume:    "Volume",
};

const ACCENT: Record<Strategy["id"], string> = {
  sniper:    "border-l-signal-amber",
  prime:     "border-l-signal-green",
  fixing:    "border-l-signal-amber/60",
  workhorse: "border-l-signal-blue",
  volume:    "border-l-signal-red",
};

export function StrategyCard({ strategy: s, status, reasoning, confidenceNow, index }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <article
      className={`group fade-up relative border border-ink-line/60 border-l-[3px] ${ACCENT[s.id]} bg-ink-surface/40 paper-grain`}
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className="flex items-start justify-between p-5 pb-4">
        <div className="flex flex-col gap-2 flex-1 min-w-0 pr-4">
          <div className="flex items-center gap-2.5 text-paper-dim">
            <span className="text-[10px] font-mono uppercase tracking-[0.22em]">
              S{index + 1}
            </span>
            <span className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-[0.14em]">
              {ICON[s.id]} {CATEGORY_LABEL[s.category]}
            </span>
            <StatusBadge status={status} />
          </div>
          <h2 className="font-display text-[24px] leading-[1.05] text-paper tracking-tight">
            {s.name}
          </h2>
          <p className="font-display italic text-paper-mute text-[13px]">
            {s.tagline}
          </p>
        </div>

        <ConfidenceRing score={confidenceNow} size={60} label="conf" />
      </div>

      <div className="grid grid-cols-4 gap-4 px-5 py-4 border-t border-ink-line/40">
        <MetricStack label="WR"   value={fmtPct1(s.winRate * 100)} sub={`n=${s.n}`} size="sm" />
        <MetricStack label="PF"   value={s.profitFactor.toFixed(2)} size="sm"
                     tone={s.profitFactor >= 2 ? "positive" : s.profitFactor >= 1.3 ? "default" : "negative"} />
        <MetricStack label="$/trd" value={fmtUSD2(s.expectancyPerTrade, true)} tone="positive" size="sm" />
        <MetricStack label="Trades/day" value={s.tradesPerSession.toFixed(1)} size="sm"
                     tone={s.tradesPerSession > 30 ? "amber" : "default"} />
      </div>

      <div className="px-5 py-4 border-t border-ink-line/40 bg-ink/30">
        <p className="text-[12px] leading-relaxed text-paper-mute">
          <span className="text-paper-dim text-[10px] uppercase tracking-[0.18em] mr-2">Now</span>
          {reasoning}
        </p>
      </div>

      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-2.5 border-t border-ink-line/40 text-paper-dim hover:text-paper transition-colors"
      >
        <span className="text-[10px] uppercase tracking-[0.22em] font-mono">
          {open ? "Hide spec" : "Full spec"}
        </span>
        <ChevronDown size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="px-5 py-5 border-t border-ink-line/40 space-y-5">
          <div>
            <h3 className="text-[10px] uppercase tracking-[0.22em] text-paper-dim font-mono mb-2">
              Why it works
            </h3>
            <p className="text-[12px] leading-relaxed text-paper-mute">{s.whyItWorks}</p>
          </div>

          <div>
            <h3 className="text-[10px] uppercase tracking-[0.22em] text-paper-dim font-mono mb-2">
              Confidence — {s.confidence}/100
            </h3>
            <p className="text-[12px] leading-relaxed text-paper-mute">{s.confidenceReasoning}</p>
          </div>

          <div>
            <h3 className="text-[10px] uppercase tracking-[0.22em] text-signal-red font-mono mb-2">
              How it dies
            </h3>
            <p className="text-[12px] leading-relaxed text-paper-mute">{s.failureMode}</p>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-[12px] pt-2 border-t border-ink-line/40">
            <SpecRow k="Trigger" v={s.triggerLogic} />
            <SpecRow k="Entry" v={s.entryRule} />
            <SpecRow k="Stop" v={`${s.stopTicks}t (in book)`} />
            <SpecRow k="Target" v={`${s.targetTicks}t (single)`} />
            <SpecRow k="Time stop" v={`${s.holdSeconds}s`} />
            <SpecRow k="Dedupe" v={`${s.dedupeSeconds}s`} />
            <SpecRow k="Lots" v={`${s.lots} lots ($${(s.lots * (s.stopTicks + 1) * 17).toFixed(0)} max risk)`} />
            <SpecRow k="Depth filter" v={s.depthMultiplier ? `${s.depthMultiplier}× restocking side` : "none"} />
            <SpecRow k="Avg win" v={fmtUSD2(s.avgWin, true)} mono />
            <SpecRow k="Avg loss" v={fmtUSD2(s.avgLoss, true)} mono />
            <SpecRow k="Best session" v={fmtUSD(s.bestSession, true)} mono />
            <SpecRow k="Worst session" v={fmtUSD(s.worstSession, true)} mono />
            <SpecRow k="HIGH-vol PF" v={s.byRegimeHigh.pf?.toFixed(2) ?? "—"} mono />
            <SpecRow k="LOW-vol PF" v={s.byRegimeLow.pf?.toFixed(2) ?? "—"} mono />
          </div>

          <div className="pt-2 border-t border-ink-line/40">
            <h3 className="text-[10px] uppercase tracking-[0.22em] text-paper-dim font-mono mb-2.5">
              Active windows ({s.buckets.length})
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {s.buckets.map(b => (
                <span key={b.start} className="font-mono text-[10px] px-2 py-0.5 bg-ink-line/30 text-paper-mute">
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
      <span className="text-[9px] uppercase tracking-[0.16em] text-paper-dim font-mono">{k}</span>
      <span className={`text-[11.5px] text-paper ${mono ? "font-mono" : ""}`}>{v}</span>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { ActiveRec, evaluateStrategies, topRecommendation } from "@/lib/recommendation";
import { ConfidenceRing } from "./ui/ConfidenceRing";
import { fmtUSD2, ukNow } from "@/lib/format";
import { TrendingUp, TrendingDown, Pause, AlertCircle } from "lucide-react";

export function RecommendationPanel() {
  const [now, setNow] = useState(ukNow());
  const [recs, setRecs] = useState<ActiveRec[]>([]);
  const [top, setTop] = useState<ActiveRec | null>(null);

  useEffect(() => {
    const update = () => {
      const t = ukNow();
      setNow(t);
      const d = new Date();
      const isWeekday = d.getUTCDay() >= 1 && d.getUTCDay() <= 5;
      const r = evaluateStrategies({ ukMinuteOfDay: t.minOfDay, isWeekday });
      setRecs(r);
      setTop(topRecommendation(r));
    };
    update();
    const id = setInterval(update, 30_000);
    return () => clearInterval(id);
  }, []);

  const inSession = now.minOfDay >= 7*60+30 && now.minOfDay <= 18*60;

  return (
    <div className="border border-ink-line/60 bg-ink-surface/40 paper-grain">
      {/* Header */}
      <div className="px-6 py-5 border-b border-ink-line/40">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] uppercase tracking-[0.22em] text-paper-dim font-mono">
            Live recommendation
          </span>
          <span className="text-[10px] font-mono text-paper-dim">
            {now.hh}:{now.mm} UK
          </span>
        </div>
        <h2 className="font-display text-xl text-paper italic font-light tracking-tight">
          {!inSession
            ? "Market closed"
            : top
              ? top.strategy.name
              : "Stand down"}
        </h2>
      </div>

      {/* Headline */}
      <div className="px-6 py-7 border-b border-ink-line/40">
        {!inSession ? (
          <div className="flex items-center gap-4">
            <Pause size={28} className="text-paper-dim shrink-0" />
            <div>
              <p className="text-paper text-base font-display italic">Outside session window.</p>
              <p className="text-paper-mute text-[13px] mt-1 leading-relaxed">
                07:30–18:00 UK only. No setup is valid pre-open or post-close.
              </p>
            </div>
          </div>
        ) : top ? (
          <div className="flex items-start gap-5">
            <ConfidenceRing score={top.confidenceNow} size={84} thickness={5} label="now" />
            <div className="flex-1 pt-1">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp size={14} className="text-signal-green" />
                <span className="text-[11px] uppercase tracking-[0.18em] text-signal-green font-mono">
                  Take when triggered
                </span>
              </div>
              <p className="text-paper text-[15px] leading-relaxed mb-3">
                {top.reasoning}
              </p>
              <div className="flex gap-6 text-[11px] font-mono text-paper-mute">
                <span>
                  Expectancy{" "}
                  <span className="text-signal-green">
                    {fmtUSD2(top.strategy.expectancyPerTrade, true)}
                  </span>
                  /trade
                </span>
                <span>
                  Stop {top.strategy.stopTicks}t · Target {top.strategy.targetTicks}t
                </span>
                <span>
                  {top.strategy.lots} lots
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-4">
            <AlertCircle size={24} className="text-signal-amber shrink-0 mt-0.5" />
            <div>
              <p className="text-paper text-base font-display italic">No active edge in this minute.</p>
              <p className="text-paper-mute text-[13px] mt-1 leading-relaxed">
                Wait for an active window. Three setups, three windows — patience pays.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* All strategies summary */}
      <div className="divide-y divide-ink-line/30">
        {recs.map((r, i) => (
          <div key={r.strategy.id} className="px-6 py-3.5 flex items-center gap-4">
            <span className="text-[10px] font-mono text-paper-dim w-6">S{i + 1}</span>
            <span className="text-[13px] text-paper flex-1">{r.strategy.name}</span>
            <StatusPill status={r.status} />
            <span className="font-mono text-[11px] tabular-nums text-paper-mute w-8 text-right">
              {r.confidenceNow}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: ActiveRec["status"] }) {
  const map = {
    ACTIVE:    { label: "ACTIVE",   cls: "text-signal-green" },
    PRIMED:    { label: "PRIMED",   cls: "text-signal-amber" },
    DORMANT:   { label: "—",        cls: "text-paper-dim" },
    DEAD_ZONE: { label: "AVOID",    cls: "text-signal-red" },
  };
  const s = map[status];
  return (
    <span className={`text-[10px] font-mono uppercase tracking-widest w-14 text-right ${s.cls}`}>
      {s.label}
    </span>
  );
}

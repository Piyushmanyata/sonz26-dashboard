"use client";

import { STRATEGIES } from "@/lib/strategies";
import { useEffect, useState } from "react";
import { ukNow } from "@/lib/format";

// 21 buckets × 30 min = 07:30 → 18:00 UK
const BUCKETS = Array.from({ length: 21 }, (_, i) => {
  const start = 7 * 60 + 30 + i * 30;
  const h = Math.floor(start / 60);
  const m = start % 60;
  return { start, label: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` };
});

const STRATS = [
  { id: "fixing", label: "Fixing", color: "#c9a957" },
  { id: "prime", label: "Prime", color: "#7d9b6a" },
  { id: "workhorse", label: "Workhorse", color: "#6e8aa3" },
];

export function TODHeatmap() {
  const [now, setNow] = useState(ukNow());

  useEffect(() => {
    const id = setInterval(() => setNow(ukNow()), 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="border border-ink-line/60 bg-ink-surface/40 paper-grain p-6">
      <div className="flex items-baseline justify-between mb-1">
        <h3 className="font-display italic text-paper text-xl tracking-tight">
          Where the edges live
        </h3>
        <span className="text-[10px] uppercase tracking-[0.22em] text-paper-dim font-mono">
          UK time · 30-min buckets
        </span>
      </div>
      <p className="text-[12px] text-paper-mute mb-6 max-w-2xl leading-relaxed">
        Filled cells = active window. Dim cells = strategy doesn&apos;t trade this slot.
        The vertical line is now.
      </p>

      <div className="space-y-3">
        {/* Time axis */}
        <div className="grid grid-cols-[80px_1fr] gap-3">
          <div />
          <div className="grid relative" style={{ gridTemplateColumns: "repeat(21, 1fr)" }}>
            {BUCKETS.map(b => (
              <div key={b.start} className="text-center">
                <span className="font-mono text-[8px] text-paper-dim">
                  {b.label.slice(0, 2)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {STRATS.map(strat => {
          const s = STRATEGIES.find(x => x.id === strat.id)!;
          const isActiveCells = new Set(s.buckets.map(b => b.start));
          const isExcludedCells = new Set(s.excludeBuckets?.map(b => b.start) ?? []);

          return (
            <div key={strat.id} className="grid grid-cols-[80px_1fr] gap-3 items-center">
              <span className="text-[11px] font-mono text-paper-mute">{strat.label}</span>
              <div className="grid relative" style={{ gridTemplateColumns: "repeat(21, 1fr)" }}>
                {BUCKETS.map(b => {
                  const active = isActiveCells.has(b.start);
                  const excluded = isExcludedCells.has(b.start);
                  const isCurrent = now.minOfDay >= b.start && now.minOfDay < b.start + 30;
                  return (
                    <div
                      key={b.start}
                      className="h-7 mx-px relative"
                      style={{
                        backgroundColor: active ? strat.color : "transparent",
                        opacity: active ? (isCurrent ? 1 : 0.6) : (excluded ? 0.4 : 0.1),
                        border: excluded ? "1px solid #b8615b40" : "1px solid #26262a40",
                      }}
                      title={`${strat.label} at ${b.label}`}
                    />
                  );
                })}
                {/* now indicator */}
                {now.minOfDay >= 7*60+30 && now.minOfDay <= 18*60 && (
                  <div
                    className="absolute top-0 bottom-0 w-px bg-paper pointer-events-none"
                    style={{
                      left: `${((now.minOfDay - (7*60+30)) / (10.5 * 60)) * 100}%`,
                    }}
                  >
                    <div className="absolute -top-1 -left-1 w-2 h-2 bg-paper rounded-full" />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bucket detail under cursor */}
      <div className="mt-6 pt-5 border-t border-ink-line/40 grid grid-cols-3 gap-6 text-[12px]">
        <Legend label="Active window" colorBlock="#7d9b6a" />
        <Legend label="Strategy doesn't trade" colorBlock="#26262a40" />
        <Legend label="Documented dead zone" colorBlock="#b8615b40" />
      </div>
    </div>
  );
}

function Legend({ label, colorBlock }: { label: string; colorBlock: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-3 h-3" style={{ backgroundColor: colorBlock, border: "1px solid #26262a" }} />
      <span className="text-paper-mute">{label}</span>
    </div>
  );
}

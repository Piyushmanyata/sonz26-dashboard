"use client";

import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";
import { Strategy } from "@/lib/strategies";
import { fmtUSD } from "@/lib/format";

interface Props {
  strategies: Strategy[];
}

export function PerformanceChart({ strategies }: Props) {
  // Build merged time series — each session date gets cumulative P&L from each strategy
  const allDates = Array.from(new Set(strategies.flatMap(s => s.sessions.map(x => x.sd)))).sort();

  // Compute running cumulative for each strategy keyed by date
  const cums: Record<string, Record<string, number>> = {};
  for (const s of strategies) {
    let cum = 0;
    cums[s.id] = {};
    for (const d of allDates) {
      const found = s.sessions.find(x => x.sd === d);
      if (found) cum += found.pnl;
      cums[s.id][d] = cum;
    }
  }

  const data = allDates.map(d => ({
    date: d.slice(5),  // MM-DD
    fixing: cums.fixing?.[d] ?? 0,
    prime: cums.prime?.[d] ?? 0,
    workhorse: cums.workhorse?.[d] ?? 0,
  }));

  return (
    <div className="border border-ink-line/60 bg-ink-surface/40 paper-grain p-6">
      <div className="flex items-baseline justify-between mb-1">
        <h3 className="font-display italic text-paper text-xl tracking-tight">
          Backtest equity, 22 sessions
        </h3>
        <span className="text-[10px] uppercase tracking-[0.22em] text-paper-dim font-mono">
          2026-03-16 → 2026-04-29
        </span>
      </div>
      <p className="text-[12px] text-paper-mute mb-6 max-w-2xl leading-relaxed">
        Cumulative net P&amp;L per strategy with revised sizing (5 lots × $300 cap, accounting for
        1-tick adverse stop slippage). All curves net of $1.70/lot round-turn cost.
      </p>

      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={data} margin={{ top: 5, right: 20, left: 5, bottom: 5 }}>
          <CartesianGrid strokeDasharray="0" stroke="#1c1c1f" vertical={false} />
          <XAxis
            dataKey="date"
            stroke="#5a564f"
            interval="preserveStartEnd"
            tick={{ fontSize: 10 }}
            tickLine={false}
            axisLine={{ stroke: "#26262a" }}
          />
          <YAxis
            stroke="#5a564f"
            tick={{ fontSize: 10 }}
            tickFormatter={(v) => `${v >= 0 ? "" : "−"}$${Math.abs(v).toLocaleString()}`}
            tickLine={false}
            axisLine={{ stroke: "#26262a" }}
            width={70}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#131315",
              border: "1px solid #26262a",
              borderRadius: 0,
              fontFamily: "JetBrains Mono",
              fontSize: 11,
              color: "#e8e4dc",
            }}
            labelStyle={{ color: "#9a948a", fontSize: 10, marginBottom: 4 }}
            formatter={(v: number, name: string) => [fmtUSD(v, true), labelMap[name as keyof typeof labelMap]]}
          />
          <Line type="monotone" dataKey="fixing"    stroke="#c9a957" strokeWidth={1.5} dot={false} name="fixing" />
          <Line type="monotone" dataKey="prime"     stroke="#7d9b6a" strokeWidth={1.5} dot={false} name="prime" />
          <Line type="monotone" dataKey="workhorse" stroke="#6e8aa3" strokeWidth={1.5} dot={false} name="workhorse" />
        </LineChart>
      </ResponsiveContainer>

      {/* Legend */}
      <div className="flex gap-6 mt-4 text-[11px] font-mono">
        <LegendDot color="#c9a957" label="Fixing Window" total={strategies[0].totalPnL} />
        <LegendDot color="#7d9b6a" label="Prime-Time" total={strategies[1].totalPnL} />
        <LegendDot color="#6e8aa3" label="Workhorse" total={strategies[2].totalPnL} />
      </div>
    </div>
  );
}

const labelMap = {
  fixing: "Fixing Window",
  prime: "Prime-Time",
  workhorse: "Workhorse",
};

function LegendDot({ color, label, total }: { color: string; label: string; total: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
      <span className="text-paper-mute">{label}</span>
      <span className="text-paper tabular-nums">{fmtUSD(total, true)}</span>
    </div>
  );
}

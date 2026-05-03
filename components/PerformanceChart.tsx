"use client";

import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";
import { Strategy } from "@/lib/strategies";
import { fmtUSD } from "@/lib/format";

interface Props {
  strategies: Strategy[];
}

const COLOR: Record<string, string> = {
  sniper:    "#c9a957",   // amber — primary
  prime:     "#7d9b6a",   // sage
  fixing:    "#b8a45b",   // softer amber
  workhorse: "#6e8aa3",   // slate
  volume:    "#b8615b",   // brick
};

const NAME: Record<string, string> = {
  sniper: "Sniper",
  prime:  "Prime-Time",
  fixing: "Fixing Window",
  workhorse: "Workhorse",
  volume: "Volume",
};

export function PerformanceChart({ strategies }: Props) {
  const allDates = Array.from(
    new Set(strategies.flatMap(s => s.sessions.map(x => x.sd)))
  ).sort();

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
    date: d.slice(5),
    sniper:    cums.sniper?.[d] ?? 0,
    prime:     cums.prime?.[d] ?? 0,
    fixing:    cums.fixing?.[d] ?? 0,
    workhorse: cums.workhorse?.[d] ?? 0,
    volume:    cums.volume?.[d] ?? 0,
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
        Cumulative net P&amp;L per strategy with revised sizing (5 lots × $300 cap, 1-tick adverse
        stop slippage). All curves net of $1.70/lot RT cost.
      </p>

      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={data} margin={{ top: 5, right: 20, left: 5, bottom: 5 }}>
          <CartesianGrid strokeDasharray="0" stroke="#1c1c1f" vertical={false} />
          <XAxis dataKey="date" stroke="#5a564f" interval="preserveStartEnd"
                 tick={{ fontSize: 10 }} tickLine={false} axisLine={{ stroke: "#26262a" }} />
          <YAxis stroke="#5a564f" tick={{ fontSize: 10 }}
                 tickFormatter={(v) => `${v >= 0 ? "" : "−"}$${Math.abs(v).toLocaleString()}`}
                 tickLine={false} axisLine={{ stroke: "#26262a" }} width={70} />
          <Tooltip
            contentStyle={{
              backgroundColor: "#131315", border: "1px solid #26262a",
              borderRadius: 0, fontFamily: "JetBrains Mono",
              fontSize: 11, color: "#e8e4dc",
            }}
            labelStyle={{ color: "#9a948a", fontSize: 10, marginBottom: 4 }}
            formatter={(v: number, name: string) => [fmtUSD(v, true), NAME[name] ?? name]}
          />
          <Line type="monotone" dataKey="sniper"    stroke={COLOR.sniper}    strokeWidth={2.5} dot={false} name="sniper" />
          <Line type="monotone" dataKey="volume"    stroke={COLOR.volume}    strokeWidth={1.5} dot={false} name="volume" strokeDasharray="3 3" />
          <Line type="monotone" dataKey="workhorse" stroke={COLOR.workhorse} strokeWidth={1.5} dot={false} name="workhorse" />
          <Line type="monotone" dataKey="prime"     stroke={COLOR.prime}     strokeWidth={1.5} dot={false} name="prime" />
          <Line type="monotone" dataKey="fixing"    stroke={COLOR.fixing}    strokeWidth={1.5} dot={false} name="fixing" strokeDasharray="2 4" />
        </LineChart>
      </ResponsiveContainer>

      <div className="grid grid-cols-5 gap-3 mt-4 text-[10px] font-mono">
        {strategies.map(s => (
          <LegendDot key={s.id} color={COLOR[s.id]} label={NAME[s.id]} total={s.totalPnL} />
        ))}
      </div>
    </div>
  );
}

function LegendDot({ color, label, total }: { color: string; label: string; total: number }) {
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
        <span className="text-paper-mute text-[10px]">{label}</span>
      </div>
      <span className="text-paper tabular-nums text-[11px]">{fmtUSD(total, true)}</span>
    </div>
  );
}

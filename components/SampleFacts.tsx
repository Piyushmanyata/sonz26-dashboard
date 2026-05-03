import { SAMPLE_FACTS, SESSIONS } from "@/lib/strategies";

export function SampleFacts() {
  const highRegime = SESSIONS.filter(s => s.regime === "HIGH").length;
  const lowRegime  = SESSIONS.filter(s => s.regime === "LOW").length;
  const avgRange   = Math.round(SESSIONS.reduce((a, s) => a + s.range_t, 0) / SESSIONS.length);

  const items: { label: string; value: string; sub?: string }[] = [
    { label: "Sessions",        value: String(SAMPLE_FACTS.totalSessions), sub: `${SAMPLE_FACTS.dateStart} → ${SAMPLE_FACTS.dateEnd}` },
    { label: "Total ticks",     value: SAMPLE_FACTS.totalTicks.toLocaleString() },
    { label: "Median range",    value: `${SAMPLE_FACTS.medianRangeTicks}t`, sub: `avg ${avgRange}t` },
    { label: "Spread = 1t",     value: `${SAMPLE_FACTS.spreadEqOnePct}%` },
    { label: "Run extension",   value: `${SAMPLE_FACTS.aggressorRunExtensionAtL5}%`, sub: "P(extend|run≥5)" },
    { label: "Absorption",      value: `${SAMPLE_FACTS.pAbsorptionAtL5}%`, sub: "L=5 zero displacement" },
    { label: "HIGH-vol days",   value: `${highRegime}/${SESSIONS.length}` },
    { label: "LOW-vol days",    value: `${lowRegime}/${SESSIONS.length}` },
  ];

  return (
    <section className="border border-ink-line/60 bg-ink-surface/40 paper-grain p-6">
      <div className="flex items-baseline justify-between mb-1">
        <h3 className="font-display italic text-paper text-xl tracking-tight">
          The tape, in twenty-two sessions
        </h3>
        <span className="text-[10px] uppercase tracking-[0.22em] text-paper-dim font-mono">
          Diagnosis · rung 1
        </span>
      </div>
      <p className="text-[12px] text-paper-mute mb-6 leading-relaxed max-w-2xl">
        The character of this regime, distilled. Spread sits at 1 tick almost always; flow is
        sticky but price barely moves; passive liquidity wins the absorption game.
        That&apos;s why every edge in this dashboard is a fade.
      </p>

      <div className="grid grid-cols-4 gap-x-6 gap-y-5">
        {items.map(item => (
          <div key={item.label} className="flex flex-col gap-0.5">
            <span className="text-[9px] uppercase tracking-[0.18em] text-paper-dim font-mono">
              {item.label}
            </span>
            <span className="font-mono text-base text-paper tabular-nums">{item.value}</span>
            {item.sub && <span className="text-[10px] text-paper-dim font-mono">{item.sub}</span>}
          </div>
        ))}
      </div>
    </section>
  );
}

import { Header } from "@/components/Header";
import { StrategyCard } from "@/components/StrategyCard";
import { RecommendationPanel } from "@/components/RecommendationPanel";
import { PerformanceChart } from "@/components/PerformanceChart";
import { TODHeatmap } from "@/components/TODHeatmap";
import { SampleFacts } from "@/components/SampleFacts";
import { LiveTapePanel } from "@/components/LiveTapePanel";
import { STRATEGIES } from "@/lib/strategies";
import { evaluateStrategies } from "@/lib/recommendation";
import { isLiveConfigured } from "@/lib/api";
import { ukNow } from "@/lib/format";

export default function Page() {
  const configured = isLiveConfigured();
  const t = ukNow();

  // Server-rendered initial recs (will refresh client-side)
  const today = new Date();
  const isWeekday = today.getUTCDay() >= 1 && today.getUTCDay() <= 5;
  const recs = evaluateStrategies({ ukMinuteOfDay: t.minOfDay, isWeekday });

  return (
    <div className="min-h-screen text-paper selection:bg-signal-amber/30">
      <Header liveConfigured={configured} />

      <main className="mx-auto max-w-[1400px] px-8 py-12 space-y-12">
        {/* Hero — the brutal truth */}
        <section className="grid grid-cols-12 gap-10 fade-up">
          <div className="col-span-7 space-y-6">
            <div>
              <span className="text-[10px] uppercase tracking-[0.22em] text-paper-dim font-mono">
                Rung 3 · top setups, fully specified
              </span>
              <h1 className="font-display text-[64px] leading-[0.95] tracking-tight text-paper mt-3">
                Three edges<br />
                <span className="italic text-signal-amber">on a tape that hates scalpers.</span>
              </h1>
            </div>
            <p className="text-paper-mute text-[15px] leading-relaxed max-w-xl">
              SONZ26 trades absorption-heavy. 93.6% of ticks sit at a one-tick spread, flow runs are
              sticky but price barely moves, momentum-follow strategies bleed. The three setups
              below all fade — they sell volatility back to the desk that just paid for it.
              All clear PF ≥ 1.3 with revised slippage-aware sizing; one clears 6.37.
            </p>
            <div className="flex gap-8 pt-4 border-t border-ink-line/40 max-w-xl">
              <Stat label="Strategies" value="3" />
              <Stat label="Triggers backtested" value="571" />
              <Stat label="Sample net P&L" value="+$19,030" />
              <Stat label="Direction" value="Fade" />
            </div>
          </div>

          <div className="col-span-5">
            <RecommendationPanel />
          </div>
        </section>

        {/* Sample facts */}
        <SampleFacts />

        {/* Strategy cards */}
        <section className="space-y-8">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="text-[10px] uppercase tracking-[0.22em] text-paper-dim font-mono">
                The playbook
              </span>
              <h2 className="font-display text-4xl text-paper italic mt-2 tracking-tight">
                Three setups, ranked by selectivity
              </h2>
            </div>
            <span className="text-[11px] font-mono text-paper-dim">
              All numbers net of $1.70/lot
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {STRATEGIES.map((s, i) => {
              const r = recs.find(x => x.strategy.id === s.id)!;
              return (
                <StrategyCard
                  key={s.id}
                  strategy={s}
                  status={r.status}
                  reasoning={r.reasoning}
                  confidenceNow={r.confidenceNow}
                  index={i}
                />
              );
            })}
          </div>
        </section>

        {/* Performance + Heatmap */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PerformanceChart strategies={STRATEGIES} />
          <TODHeatmap />
        </section>

        {/* Live tape feed */}
        <LiveTapePanel
          initialStatus={{ configured, lastResult: undefined }}
        />

        {/* Doctrine reminders */}
        <section className="grid grid-cols-3 gap-6 pt-4">
          <Doctrine
            title="Three losers, day done."
            body="Hard rule. The desk always trades tomorrow; this account does not always survive today."
          />
          <Doctrine
            title="Risk does not scale up."
            body="Always $300 max per trade. After wins is when the cognitive errors compound; after losses is when discipline matters most."
          />
          <Doctrine
            title="Targets only tighten."
            body="Stops only move toward break-even, never away. Never widen a target. Never add to a loser."
          />
        </section>

        <footer className="pt-8 border-t border-ink-line/40 flex items-center justify-between text-[10px] font-mono text-paper-dim">
          <span>edge.desk · SONZ26 · v0.1 · 22-session backtest</span>
          <span>built with patience and brutal data hygiene</span>
        </footer>
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[9px] uppercase tracking-[0.18em] text-paper-dim font-mono">{label}</span>
      <span className="font-mono text-lg text-paper tabular-nums">{value}</span>
    </div>
  );
}

function Doctrine({ title, body }: { title: string; body: string }) {
  return (
    <div className="border-l-2 border-signal-amber/60 pl-5 py-2">
      <h4 className="font-display italic text-paper text-lg tracking-tight mb-2">{title}</h4>
      <p className="text-[12px] text-paper-mute leading-relaxed">{body}</p>
    </div>
  );
}

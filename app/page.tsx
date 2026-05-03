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

  const today = new Date();
  const isWeekday = today.getUTCDay() >= 1 && today.getUTCDay() <= 5;
  const recs = evaluateStrategies({ ukMinuteOfDay: t.minOfDay, isWeekday });

  const totalTriggers = STRATEGIES.reduce((acc, s) => acc + s.n, 0);
  const totalPnL = STRATEGIES.reduce((acc, s) => acc + s.totalPnL, 0);
  const maxTradesPerDay = Math.max(...STRATEGIES.map(s => s.tradesPerSession));

  return (
    <div className="min-h-screen text-paper selection:bg-signal-amber/30">
      <Header liveConfigured={configured} />

      <main className="mx-auto max-w-[1400px] px-8 py-12 space-y-12">
        {/* Hero */}
        <section className="grid grid-cols-12 gap-10 fade-up">
          <div className="col-span-7 space-y-6">
            <div>
              <span className="text-[10px] uppercase tracking-[0.22em] text-paper-dim font-mono">
                Rung 3 · top setups, fully specified
              </span>
              <h1 className="font-display text-[60px] leading-[0.95] tracking-tight text-paper mt-3">
                Five edges<br />
                <span className="italic text-signal-amber">on a tape that hates scalpers.</span>
              </h1>
            </div>
            <p className="text-paper-mute text-[15px] leading-relaxed max-w-xl">
              SONZ26 trades absorption-heavy. 93.6% of ticks sit at one-tick spread, flow runs are
              sticky but price barely moves, momentum-follow strategies bleed. The five setups
              below all fade — they sell volatility back to the desk that just paid for it.
              All clear PF ≥ 1.3 with revised slippage-aware sizing; the best one clears 2.18 with
              n=449.
            </p>
            <div className="flex gap-8 pt-4 border-t border-ink-line/40 max-w-xl">
              <Stat label="Strategies" value="5" />
              <Stat label="Triggers backtested" value={totalTriggers.toLocaleString()} />
              <Stat label="Sample net P&L" value={`+$${totalPnL.toLocaleString("en-US", { maximumFractionDigits: 0 })}`} />
              <Stat label="Max trades/day" value={maxTradesPerDay.toFixed(0)} />
            </div>
          </div>

          <div className="col-span-5">
            <RecommendationPanel />
          </div>
        </section>

        <SampleFacts />

        {/* Strategy cards — 2 wide rows: top row 2 (sniper+prime), 3 below */}
        <section className="space-y-8">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="text-[10px] uppercase tracking-[0.22em] text-paper-dim font-mono">
                The playbook
              </span>
              <h2 className="font-display text-4xl text-paper italic mt-2 tracking-tight">
                Five setups, ranked by category
              </h2>
            </div>
            <span className="text-[11px] font-mono text-paper-dim">
              All numbers net of $1.70/lot
            </span>
          </div>

          {/* Top tier: sniper + prime */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {STRATEGIES.slice(0, 2).map((s, i) => {
              const r = recs.find(x => x.strategy.id === s.id)!;
              return (
                <StrategyCard
                  key={s.id} strategy={s} status={r.status}
                  reasoning={r.reasoning} confidenceNow={r.confidenceNow} index={i}
                />
              );
            })}
          </div>

          {/* Second tier: fixing + workhorse + volume */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {STRATEGIES.slice(2).map((s, i) => {
              const r = recs.find(x => x.strategy.id === s.id)!;
              return (
                <StrategyCard
                  key={s.id} strategy={s} status={r.status}
                  reasoning={r.reasoning} confidenceNow={r.confidenceNow} index={i + 2}
                />
              );
            })}
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PerformanceChart strategies={STRATEGIES} />
          <TODHeatmap />
        </section>

        <LiveTapePanel initialStatus={{ configured, lastResult: undefined }} />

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
          <span>edge.desk · SONZ26 · v0.2 · 5 strategies · 22-session backtest</span>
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
      <span className="font-mono text-base text-paper tabular-nums">{value}</span>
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

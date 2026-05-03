// ============================================================================
// SONZ26 EDGE LIBRARY
// All numbers backed by 22-session backtest (2026-03-16 → 2026-04-29)
// 141,769 ticks, costs $1.70/lot RT, slippage 1t adverse on stops, 0 on limits
// Sizing: lots = floor(300 / ((stop_t + 1) * 17))   // accounts for 1t slip
// ============================================================================

import strategiesJson from "@/data/strategies.json";
import sessionsJson from "@/data/sessions.json";

export type Regime = "HIGH" | "LOW";
export type Status = "ACTIVE" | "DORMANT" | "DEAD_ZONE";

export interface BucketRange {
  start: number;  // minute of day
  end: number;
  label: string;
}

export interface Strategy {
  id: "fixing" | "prime" | "workhorse";
  name: string;
  tagline: string;
  description: string;
  triggerLogic: string;
  entryRule: string;
  stopTicks: number;
  targetTicks: number;
  holdSeconds: number;
  lots: number;
  buckets: BucketRange[];
  excludeBuckets?: BucketRange[];
  depthMultiplier: number | null;
  whyItWorks: string;
  failureMode: string;
  confidence: number;            // 0..100
  confidenceReasoning: string;

  // Backtest metrics
  n: number;
  winRate: number;               // 0..1
  profitFactor: number;
  avgWin: number;                // $ per lot
  avgLoss: number;               // $ per lot
  expectancyPerTrade: number;    // $ with sizing
  totalPnL: number;
  positiveSessions: number;
  totalSessions: number;
  worstSession: number;
  bestSession: number;
  byRegimeHigh: { n: number; pf: number | null };
  byRegimeLow:  { n: number; pf: number | null };
  sessions: { sd: string; n: number; pnl: number; cum: number }[];
}

const bkt = (h: number, m: number): BucketRange => {
  const start = h * 60 + m;
  const end = start + 30;
  const fmt = (t: number) => {
    const hh = Math.floor(t / 60).toString().padStart(2, "0");
    const mm = (t % 60).toString().padStart(2, "0");
    return `${hh}:${mm}`;
  };
  return { start, end, label: `${fmt(start)}–${fmt(end)}` };
};

const PRIME_BUCKETS: BucketRange[] = [
  bkt(9, 30), bkt(10, 30), bkt(13, 30), bkt(16, 0), bkt(16, 30),
];
const DEAD_BUCKETS: BucketRange[] = [
  bkt(10, 0), bkt(12, 0), bkt(13, 0),
];

// ALL UK trading hours 07:30–18:00 minus dead zones
const ALL_DAY_EXCEPT_DEAD: BucketRange[] = [];
for (let h = 7; h < 18; h++) {
  for (let m = 0; m < 60; m += 30) {
    if (h === 7 && m === 0) continue;
    const start = h * 60 + m;
    if (DEAD_BUCKETS.some(d => d.start === start)) continue;
    ALL_DAY_EXCEPT_DEAD.push(bkt(h, m));
  }
}

function buildStrategy(
  id: Strategy["id"],
  meta: Pick<Strategy,
    "name" | "tagline" | "description" | "triggerLogic" | "entryRule" |
    "stopTicks" | "targetTicks" | "holdSeconds" | "lots" |
    "buckets" | "excludeBuckets" | "depthMultiplier" |
    "whyItWorks" | "failureMode" | "confidence" | "confidenceReasoning"
  >,
  raw: any
): Strategy {
  return {
    id,
    ...meta,
    n: raw.n,
    winRate: raw.wr,
    profitFactor: raw.pf,
    avgWin: raw.avg_w,
    avgLoss: raw.avg_l,
    expectancyPerTrade: raw.e_trade,
    totalPnL: raw.total,
    positiveSessions: raw.positive_sessions,
    totalSessions: raw.total_sessions,
    worstSession: raw.worst_session,
    bestSession: raw.best_session,
    byRegimeHigh: { n: raw.by_regime_high.n, pf: raw.by_regime_high.pf },
    byRegimeLow:  { n: raw.by_regime_low.n,  pf: raw.by_regime_low.pf  },
    sessions: raw.sessions,
  };
}

export const STRATEGIES: Strategy[] = [
  buildStrategy("fixing", {
    name: "Fixing Window Fade",
    tagline: "Sniper edge inside the 16:00 fix",
    description:
      "The London 16:00 fixing window concentrates desks unwinding inventory. " +
      "Sweeps that widen the spread by one tick almost always retrace within 60 seconds " +
      "as market makers refill the depleted level.",
    triggerLogic:
      "spread widens 1→2 AND last aggressor ≠ 0 AND time ∈ [16:00, 16:30] AND ≥30s since last trigger",
    entryRule:
      "Passive limit on the side just consumed: buy sweep ⇒ limit BUY at new bid; sell sweep ⇒ limit SELL at new ask",
    stopTicks: 2, targetTicks: 1, holdSeconds: 120, lots: 5,
    buckets: [bkt(16, 0)],
    depthMultiplier: null,
    whyItWorks:
      "End-of-day fix volume is mechanical hedging, not informed flow. Each sweep is followed by aggressive replenishment. Win rate 89.5% reflects this.",
    failureMode:
      "If LSEG fixing protocol changes timing, or if a tier-1 event (BoE, NFP) lands in the window, the mean-reversion thesis breaks. Suspend on event days.",
    confidence: 78,
    confidenceReasoning:
      "Highest expectancy per trade in the lineup, but n=95 across one 30-min slot ≈ 4 triggers/session — sample is concentrated. Both regimes positive, 18/19 sessions positive, but worst day -$383 (2 stops compounding).",
  }, strategiesJson.fixing_window),

  buildStrategy("prime", {
    name: "Prime-Time Fade",
    tagline: "Five buckets where reversion is mechanical",
    description:
      "The five most liquid 30-minute slots of the session — open, mid-morning, post-lunch reset, " +
      "and the fix window. All confirmed PF > 1.4 standalone, with the 1.5× depth filter for adverse selection control.",
    triggerLogic:
      "spread 1→2 AND restock side ≥ 1.5× other side AND time ∈ {09:30, 10:30, 13:30, 16:00, 16:30}",
    entryRule:
      "Passive limit on the consumed side. Cancel if unfilled in 60s.",
    stopTicks: 2, targetTicks: 1, holdSeconds: 120, lots: 5,
    buckets: PRIME_BUCKETS,
    depthMultiplier: 1.5,
    whyItWorks:
      "Liquidity provision dominates absorption-heavy windows. The 1.5× depth filter keeps you out of trades where the restocked side is too thin to defend. WR 87.2% across n=117.",
    failureMode:
      "Adverse selection rises if HFT participants tighten passive quotes. Monitor fill rate (currently 38%) — if it drops below 30% sustained, you're getting picked off.",
    confidence: 84,
    confidenceReasoning:
      "Best PF/n trade-off. n=117 is solid, PF 3.01 is well above the 1.3 floor, both regimes positive, 18/19 sessions profitable. Minor concern: 5 buckets only — one regime shift to one bucket can swing performance.",
  }, strategiesJson.prime_time),

  buildStrategy("workhorse", {
    name: "Workhorse Fade",
    tagline: "All day except the dead zones",
    description:
      "The same trigger as Prime-Time, but applied across all sessions hours except the three documented dead zones " +
      "(10:00–10:30, 12:00–12:30, 13:00–13:30). Higher trigger frequency, lower expectancy per trade.",
    triggerLogic:
      "spread 1→2 AND restock side ≥ 1.5× other side AND time ∉ dead zones AND in 07:30–17:55",
    entryRule:
      "Same as Prime-Time. Passive limit on consumed side.",
    stopTicks: 2, targetTicks: 1, holdSeconds: 120, lots: 5,
    buckets: ALL_DAY_EXCEPT_DEAD,
    excludeBuckets: DEAD_BUCKETS,
    depthMultiplier: 1.5,
    whyItWorks:
      "Same absorption mechanic as Prime-Time, but trades the broader day. Lower PF (1.64) reflects diluted edge from less-active periods, but n=359 gives statistical confidence.",
    failureMode:
      "If realized volatility falls further (current sample-end RV is already 0.99 vs 1.78 at start), trigger frequency drops and remaining triggers cluster in noisier hours. Detection: weekly trigger count below 12/session ⇒ throttle.",
    confidence: 76,
    confidenceReasoning:
      "Largest n (359) gives tightest CIs on win-rate and PF, but PF 1.64 leaves limited margin. 18/22 positive sessions with sizing-corrected -$272 worst day. The 'volume' play — more trades, less per trade.",
  }, strategiesJson.workhorse),
];

export const SESSIONS: { date: string; range_t: number; rv: number; regime: Regime; volume: number }[] =
  sessionsJson.map((s: any) => ({
    date: s.date,
    range_t: s.range_t,
    rv: s.rv,
    regime: s.regime as Regime,
    volume: s.volume,
  }));

// Sample-wide summary (rung 1 facts)
export const SAMPLE_FACTS = {
  totalTicks: 141_769,
  totalSessions: 22,
  dateStart: "2026-03-16",
  dateEnd: "2026-04-29",
  medianRangeTicks: 22,
  medianTradesPerSession: 5_241,
  spreadEqOnePct: 93.6,
  aggressorRunExtensionAtL5: 79.5,
  pAbsorptionAtL5: 95.7,
  bearishCloseSkew: "11/22 sessions close in bottom quartile of range",
};

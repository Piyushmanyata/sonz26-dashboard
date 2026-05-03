// ============================================================================
// SONZ26 EDGE LIBRARY — 5 strategies
// All numbers backed by 22-session backtest (2026-03-16 → 2026-04-29)
// 141,769 ticks, costs $1.70/lot RT, slippage 1t adverse on stops, 0 on limits
// Sizing: lots = floor(300 / ((stop_t + 1) * 17))   // accounts for 1t slip
// ============================================================================

import strategiesJson from "@/data/strategies.json";
import sessionsJson from "@/data/sessions.json";

export type Regime = "HIGH" | "LOW";
export type Status = "ACTIVE" | "DORMANT" | "DEAD_ZONE";

export interface BucketRange {
  start: number;
  end: number;
  label: string;
}

export interface Strategy {
  id: "fixing" | "prime" | "workhorse" | "sniper" | "volume";
  name: string;
  tagline: string;
  description: string;
  triggerLogic: string;
  entryRule: string;
  stopTicks: number;
  targetTicks: number;
  holdSeconds: number;
  dedupeSeconds: number;
  lots: number;
  buckets: BucketRange[];
  excludeBuckets?: BucketRange[];
  depthMultiplier: number | null;
  whyItWorks: string;
  failureMode: string;
  confidence: number;
  confidenceReasoning: string;
  tradesPerSession: number;
  category: "rare" | "selective" | "core" | "volume";

  n: number;
  winRate: number;
  profitFactor: number;
  avgWin: number;
  avgLoss: number;
  expectancyPerTrade: number;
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
  const fmt = (t: number) => {
    const hh = Math.floor(t / 60).toString().padStart(2, "0");
    const mm = (t % 60).toString().padStart(2, "0");
    return `${hh}:${mm}`;
  };
  return { start, end: start + 30, label: `${fmt(start)}–${fmt(start + 30)}` };
};

const PRIME_BUCKETS: BucketRange[] = [
  bkt(9, 30), bkt(10, 30), bkt(13, 30), bkt(16, 0), bkt(16, 30),
];
const STRONG_BUCKETS: BucketRange[] = [
  bkt(9, 30), bkt(10, 30), bkt(12, 30), bkt(13, 30), bkt(15, 0),
  bkt(16, 0), bkt(16, 30), bkt(17, 30),
];
const DEAD_BUCKETS: BucketRange[] = [
  bkt(10, 0), bkt(12, 0), bkt(13, 0),
];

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
    "stopTicks" | "targetTicks" | "holdSeconds" | "dedupeSeconds" | "lots" |
    "buckets" | "excludeBuckets" | "depthMultiplier" |
    "whyItWorks" | "failureMode" | "confidence" | "confidenceReasoning" |
    "tradesPerSession" | "category"
  >,
  raw: any
): Strategy {
  return {
    id, ...meta,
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
  buildStrategy("sniper", {
    name: "Sniper Fade",
    tagline: "The cleanest edge in the book",
    description:
      "Trade the same fade trigger only inside the eight 30-min buckets the data " +
      "ranks as positive-expectancy. No depth filter — the TOD selectivity is itself " +
      "the filter. Highest combined PF×n in the playbook, both chronological halves PF > 2.",
    triggerLogic:
      "spread 1→2 AND last aggressor ≠ 0 AND time ∈ {09:30, 10:30, 12:30, 13:30, 15:00, 16:00, 16:30, 17:30} AND ≥15s since last trigger",
    entryRule:
      "Passive limit on the side just consumed. Cancel if unfilled in 60s.",
    stopTicks: 2, targetTicks: 1, holdSeconds: 120, dedupeSeconds: 15, lots: 5,
    buckets: STRONG_BUCKETS,
    depthMultiplier: null,
    whyItWorks:
      "Each of these buckets is independently profitable in raw bucket-level analysis (PF > 1.4 each, several PF > 2). Stacking them is additive without dilution. The dedupe at 15s captures rapid sweep clusters that 30s would miss.",
    failureMode:
      "If any one of the eight buckets degrades materially (PF dropping below 1.0 in rolling 5-session window), retire that bucket and recompute. The 16:00 fix bucket carries the heaviest weight — protect it.",
    confidence: 88,
    confidenceReasoning:
      "Best edge by every metric: PF 2.18, n=449, 21/22 sessions positive, worst day -$102, both chronological halves PF > 2. This is the recommended primary strategy.",
    tradesPerSession: 20.4,
    category: "core",
  }, strategiesJson.sniper),

  buildStrategy("prime", {
    name: "Prime-Time Fade",
    tagline: "Five buckets, depth-confluence filter",
    description:
      "Tighter cousin of Sniper. Fewer buckets (5 vs 8), but adds the 1.5× depth filter " +
      "to make sure the restocked side is actually defendable. Highest WR among regular setups.",
    triggerLogic:
      "spread 1→2 AND restock side ≥ 1.5× other side AND time ∈ {09:30, 10:30, 13:30, 16:00, 16:30}",
    entryRule:
      "Passive limit on the consumed side. Cancel if unfilled in 60s.",
    stopTicks: 2, targetTicks: 1, holdSeconds: 120, dedupeSeconds: 30, lots: 5,
    buckets: PRIME_BUCKETS,
    depthMultiplier: 1.5,
    whyItWorks:
      "Liquidity provision dominates absorption-heavy windows. The 1.5× depth filter keeps you out of trades where the restocked side is too thin. WR 87.2% across n=117.",
    failureMode:
      "Adverse selection rises if HFT participants tighten passive quotes. Monitor fill rate (currently 38%) — if it drops below 30% sustained, you're getting picked off.",
    confidence: 84,
    confidenceReasoning:
      "PF 3.01 well above floor, both regimes positive, 18/19 sessions profitable, worst day only -$26. Smaller n than Sniper but tighter average loss.",
    tradesPerSession: 5.3,
    category: "selective",
  }, strategiesJson.prime_time),

  buildStrategy("fixing", {
    name: "Fixing Window Fade",
    tagline: "Sniper edge inside the 16:00 fix",
    description:
      "The London 16:00 fixing window concentrates desks unwinding inventory. " +
      "Mechanical hedging means sweeps reliably retrace within 60 seconds.",
    triggerLogic:
      "spread 1→2 AND last aggressor ≠ 0 AND time ∈ [16:00, 16:30] AND ≥30s since last trigger",
    entryRule:
      "Passive limit on the side just consumed.",
    stopTicks: 2, targetTicks: 1, holdSeconds: 120, dedupeSeconds: 30, lots: 5,
    buckets: [bkt(16, 0)],
    depthMultiplier: null,
    whyItWorks:
      "End-of-day fix volume is mechanical hedging, not informed flow. Each sweep is followed by aggressive replenishment. Win rate 89.5% reflects this.",
    failureMode:
      "If LSEG fixing protocol changes timing, or if a tier-1 event (BoE, NFP) lands in the window, the mean-reversion thesis breaks. Suspend on event days.",
    confidence: 78,
    confidenceReasoning:
      "Highest expectancy per trade ($57.71) but n=95 across one 30-min slot — sample concentrated. Worst day -$383 (two stops compounding).",
    tradesPerSession: 4.3,
    category: "rare",
  }, strategiesJson.fixing_window),

  buildStrategy("workhorse", {
    name: "Workhorse Fade",
    tagline: "Conservative all-day variant",
    description:
      "Fade trigger across all session hours minus the three documented dead zones. " +
      "Adds the 1.5× depth filter for capital preservation. The conservative cousin of Sniper.",
    triggerLogic:
      "spread 1→2 AND restock side ≥ 1.5× other side AND time ∉ dead zones AND in 07:30–17:55",
    entryRule:
      "Passive limit on consumed side.",
    stopTicks: 2, targetTicks: 1, holdSeconds: 120, dedupeSeconds: 30, lots: 5,
    buckets: ALL_DAY_EXCEPT_DEAD,
    excludeBuckets: DEAD_BUCKETS,
    depthMultiplier: 1.5,
    whyItWorks:
      "Same absorption mechanic as Sniper, but trades the broader day. Lower PF (1.64) reflects diluted edge from less-active periods, but n=359 gives statistical confidence and the depth filter caps tail risk.",
    failureMode:
      "If realized volatility falls further (sample-end RV is 0.99 vs 1.78 at start), trigger frequency drops and remaining triggers cluster in noisier hours. Detection: weekly trigger count below 12/session ⇒ throttle.",
    confidence: 76,
    confidenceReasoning:
      "Largest n excluding Volume gives tightest CIs, but PF 1.64 leaves moderate margin. 18/22 positive sessions, sizing-corrected -$272 worst day.",
    tradesPerSession: 16.3,
    category: "core",
  }, strategiesJson.workhorse),

  buildStrategy("volume", {
    name: "Volume Fade",
    tagline: "Maximum trades. Tight margins.",
    description:
      "The maximum-frequency variant. Same fade trigger, no depth filter, dedupe down to 15s, " +
      "all session hours minus dead zones. ~44 trades per session. PF just above the inclusion floor — " +
      "this is the volume play, NOT the cleanest edge.",
    triggerLogic:
      "spread 1→2 AND last aggressor ≠ 0 AND time ∉ dead zones AND ≥15s since last trigger",
    entryRule:
      "Passive limit on consumed side. No depth confirmation.",
    stopTicks: 2, targetTicks: 1, holdSeconds: 120, dedupeSeconds: 15, lots: 5,
    buckets: ALL_DAY_EXCEPT_DEAD,
    excludeBuckets: DEAD_BUCKETS,
    depthMultiplier: null,
    whyItWorks:
      "Without the depth filter you take more setups that the absorption mechanic still catches; you also take more that fail. WR drops to 73% but n triples vs Workhorse, total P&L is highest in the playbook (+$15,665 backtest). For a trader who needs activity to stay sharp.",
    failureMode:
      "PF 1.41 is decay-sensitive. The first chronological half had PF 1.30, second half 2.19 — currently improving, but a 0.2 PF drop puts this below the §8.6 floor. Worst day -$1,377 means ONE bad session can wipe two weeks of gains. Hard rule: cut sizing to 3 lots after any -$500 day on this setup, and pull the strategy after any -$1000 day.",
    confidence: 64,
    confidenceReasoning:
      "Trades the most (957 in 22 sessions = ~44/day) and produces the most $ but also has the worst tail risk. PF 1.41 is the lowest in the lineup. Use this when the cleaner setups aren't firing — NOT as your default.",
    tradesPerSession: 43.5,
    category: "volume",
  }, strategiesJson.volume),
];

export const SESSIONS: { date: string; range_t: number; rv: number; regime: Regime; volume: number }[] =
  sessionsJson.map((s: any) => ({
    date: s.date, range_t: s.range_t, rv: s.rv,
    regime: s.regime as Regime, volume: s.volume,
  }));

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

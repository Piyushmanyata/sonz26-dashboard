// ============================================================================
// LIVE TICK STREAM ANALYZER — 5 strategies
// ============================================================================

import { TickRow } from "./api";

const TICK = 0.005;
const TICK_VAL = 17.0;
const RT_COST = 1.70;

const PRIME_BUCKETS  = new Set([9*60+30, 10*60+30, 13*60+30, 16*60, 16*60+30]);
const STRONG_BUCKETS = new Set([9*60+30, 10*60+30, 12*60+30, 13*60+30, 15*60, 16*60, 16*60+30, 17*60+30]);
const DEAD_BUCKETS   = new Set([10*60, 12*60, 13*60]);
const FIXING_BUCKET  = 16*60;

export type StrategyKey = "fixing" | "prime" | "workhorse" | "sniper" | "volume";

interface TriggerSim {
  bucket: number;
  side: 1 | -1;
  entryPx: number;
  exitPx: number;
  exitEvent: "TARGET" | "STOP" | "TIME";
  pnlTicks: number;
  pnlDollarsPerLot: number;
  holdSec: number;
  strategies: StrategyKey[];
}

type PerStrategyCounter = Record<StrategyKey, number>;
const zero = (): PerStrategyCounter => ({ fixing: 0, prime: 0, workhorse: 0, sniper: 0, volume: 0 });

export interface StreamAnalysis {
  totalTicks: number;
  spreadTransitions: number;
  triggers: PerStrategyCounter;
  fills:    PerStrategyCounter;
  wins:     PerStrategyCounter;
  pnlPerLot:PerStrategyCounter;
  trades: TriggerSim[];
  diagnostics: {
    medianSpreadTicks: number;
    pctSpreadOne: number;
    aggressorBuyPct: number;
    aggressorSellPct: number;
    rangeTicks: number;
    rvFiveMin: number;
    regime: "HIGH" | "LOW";
  };
}

function quantile(arr: number[], q: number): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const i = Math.min(sorted.length - 1, Math.floor(q * sorted.length));
  return sorted[i];
}

/** Per-strategy dedupe state. */
interface DedupeState {
  fixing: number;
  prime: number;
  workhorse: number;
  sniper: number;
  volume: number;
}

export function analyzeStream(rows: TickRow[]): StreamAnalysis {
  const out: StreamAnalysis = {
    totalTicks: rows.length,
    spreadTransitions: 0,
    triggers: zero(),
    fills: zero(),
    wins: zero(),
    pnlPerLot: zero(),
    trades: [],
    diagnostics: {
      medianSpreadTicks: 0, pctSpreadOne: 0,
      aggressorBuyPct: 0, aggressorSellPct: 0,
      rangeTicks: 0, rvFiveMin: 0, regime: "LOW",
    },
  };

  if (rows.length === 0) return out;

  rows.sort((a, b) =>
    (a.timestamp + a.millisecond/1e6) - (b.timestamp + b.millisecond/1e6));

  // Diagnostics
  const spreads: number[] = [];
  const prices: number[] = [];
  let buys = 0, sells = 0, signed = 0;
  for (const r of rows) {
    const sp = Math.round((r.bestAsk - r.bestBid) / TICK);
    spreads.push(sp); prices.push(r.price);
    if (r.tradeType === 1) { buys++; signed++; }
    else if (r.tradeType === -1) { sells++; signed++; }
  }
  out.diagnostics.medianSpreadTicks = quantile(spreads, 0.5);
  out.diagnostics.pctSpreadOne = spreads.filter(s => s === 1).length / spreads.length;
  out.diagnostics.aggressorBuyPct = signed > 0 ? buys / signed : 0;
  out.diagnostics.aggressorSellPct = signed > 0 ? sells / signed : 0;
  out.diagnostics.rangeTicks = Math.round((Math.max(...prices) - Math.min(...prices)) / TICK);

  const fiveMinReturns: number[] = [];
  let bucketStart = -1, bucketOpen = 0, bucketLast = 0;
  for (const r of rows) {
    const mid = (r.bestBid + r.bestAsk) / 2;
    const t5 = Math.floor(r.timestamp / 300);
    if (bucketStart === -1) { bucketStart = t5; bucketOpen = mid; }
    if (t5 !== bucketStart) {
      fiveMinReturns.push((bucketLast - bucketOpen) / TICK);
      bucketStart = t5; bucketOpen = mid;
    }
    bucketLast = mid;
  }
  if (fiveMinReturns.length > 1) {
    const mean = fiveMinReturns.reduce((a, b) => a + b, 0) / fiveMinReturns.length;
    const variance = fiveMinReturns.reduce((a, b) => a + (b - mean) ** 2, 0) / fiveMinReturns.length;
    out.diagnostics.rvFiveMin = Math.sqrt(variance);
  }
  out.diagnostics.regime = out.diagnostics.rvFiveMin > 1.0 ? "HIGH" : "LOW";

  // Trigger detection
  let lastAgg = 0;
  const lastTrig: DedupeState = { fixing: -Infinity, prime: -Infinity, workhorse: -Infinity, sniper: -Infinity, volume: -Infinity };

  for (let i = 1; i < rows.length; i++) {
    const prev = rows[i-1], cur = rows[i];
    const prevSp = Math.round((prev.bestAsk - prev.bestBid) / TICK);
    const curSp  = Math.round((cur.bestAsk  - cur.bestBid)  / TICK);

    if (prev.tradeType === 1 || prev.tradeType === -1) lastAgg = prev.tradeType;

    if (!(prevSp === 1 && curSp === 2 && lastAgg !== 0)) continue;
    out.spreadTransitions++;

    const ukDate = new Date(cur.timestamp * 1000);
    const minOfDay = ukDate.getUTCHours() * 60 + ukDate.getUTCMinutes();
    if (minOfDay < 7*60+30 || minOfDay > 17*60+55) continue;

    const ts = cur.timestamp + cur.millisecond/1e6;
    const bucket = Math.floor(minOfDay / 30) * 30;
    const tradeSide = (-lastAgg) as 1 | -1;
    const limPx = tradeSide === 1 ? cur.bestBid : cur.bestAsk;

    const depthOk = tradeSide === 1
      ? cur.bidSize >= 1.5 * cur.askSize
      : cur.askSize >= 1.5 * cur.bidSize;

    // Each strategy: in-window + dedupe + (optional) depth filter
    const fires: Record<StrategyKey, boolean> = {
      fixing:    bucket === FIXING_BUCKET                      && (ts - lastTrig.fixing) >= 30,
      prime:     PRIME_BUCKETS.has(bucket) && depthOk          && (ts - lastTrig.prime) >= 30,
      workhorse: !DEAD_BUCKETS.has(bucket) && depthOk          && (ts - lastTrig.workhorse) >= 30,
      sniper:    STRONG_BUCKETS.has(bucket)                    && (ts - lastTrig.sniper) >= 15,
      volume:    !DEAD_BUCKETS.has(bucket)                     && (ts - lastTrig.volume) >= 15,
    };

    if (!fires.fixing && !fires.prime && !fires.workhorse && !fires.sniper && !fires.volume) continue;

    (Object.keys(fires) as StrategyKey[]).forEach(k => { if (fires[k]) lastTrig[k] = ts; });

    let entIdx = -1;
    for (let j = i + 1; j < rows.length; j++) {
      const dt = (rows[j].timestamp + rows[j].millisecond/1e6) - ts;
      if (dt > 60) break;
      if ((tradeSide === 1 && rows[j].price <= limPx + 1e-9) ||
          (tradeSide === -1 && rows[j].price >= limPx - 1e-9)) {
        entIdx = j; break;
      }
    }

    (Object.keys(fires) as StrategyKey[]).forEach(k => { if (fires[k]) out.triggers[k]++; });
    if (entIdx === -1) continue;
    (Object.keys(fires) as StrategyKey[]).forEach(k => { if (fires[k]) out.fills[k]++; });

    const ep = limPx;
    const stopPx   = tradeSide === 1 ? ep - 2*TICK : ep + 2*TICK;
    const targetPx = tradeSide === 1 ? ep + 1*TICK : ep - 1*TICK;
    const entT = rows[entIdx].timestamp + rows[entIdx].millisecond/1e6;

    let exitEvent: "TARGET" | "STOP" | "TIME" = "TIME";
    let exitPx = ep, holdSec = 0;

    for (let k = entIdx + 1; k < rows.length; k++) {
      const tk = rows[k].timestamp + rows[k].millisecond/1e6;
      const elapsed = tk - entT;
      const p = rows[k].price;

      const stopHit =
        (tradeSide === 1 && p <= stopPx + 1e-9) ||
        (tradeSide === -1 && p >= stopPx - 1e-9);
      if (stopHit) {
        exitEvent = "STOP";
        exitPx = tradeSide === 1 ? stopPx - TICK : stopPx + TICK;
        holdSec = elapsed; break;
      }
      if (elapsed >= 120) {
        exitEvent = "TIME";
        exitPx = tradeSide === 1 ? rows[k].bestBid : rows[k].bestAsk;
        holdSec = elapsed; break;
      }
      if ((tradeSide === 1 && p >= targetPx - 1e-9) ||
          (tradeSide === -1 && p <= targetPx + 1e-9)) {
        exitEvent = "TARGET"; exitPx = targetPx; holdSec = elapsed; break;
      }
    }

    const pnlTicks = tradeSide === 1 ? (exitPx - ep) / TICK : (ep - exitPx) / TICK;
    const pnlDollarsPerLot = pnlTicks * TICK_VAL - RT_COST;
    const isWin = pnlDollarsPerLot > 0;

    (Object.keys(fires) as StrategyKey[]).forEach(k => {
      if (fires[k]) {
        out.pnlPerLot[k] += pnlDollarsPerLot;
        if (isWin) out.wins[k]++;
      }
    });

    out.trades.push({
      bucket, side: tradeSide, entryPx: ep, exitPx, exitEvent,
      pnlTicks, pnlDollarsPerLot, holdSec,
      strategies: (Object.keys(fires) as StrategyKey[]).filter(k => fires[k]),
    });
  }

  return out;
}

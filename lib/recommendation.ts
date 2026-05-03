// Live recommendation logic — 5 strategies
// Takes current UK time + (optionally) live tape state, returns active setups
// with confidence + plain-language reasoning.

import { STRATEGIES, Strategy } from "./strategies";

export interface ActiveRec {
  strategy: Strategy;
  status: "ACTIVE" | "PRIMED" | "DORMANT" | "DEAD_ZONE";
  reasoning: string;
  confidenceNow: number;
}

export interface DeskState {
  ukMinuteOfDay: number;
  isWeekday: boolean;
  rvRegime?: "HIGH" | "LOW";
  recentStops?: number;
}

const reasoningById = (
  id: Strategy["id"],
  bucketLabel: string | undefined
): string => {
  switch (id) {
    case "sniper":
      return `Sniper window ${bucketLabel ?? ""} live. Wait for spread 1→2 + signed aggressor; passive limit on consumed side.`;
    case "prime":
      return `Prime bucket ${bucketLabel ?? ""} active. Same trigger, but only fire if restock side ≥ 1.5× the other side.`;
    case "fixing":
      return `Fixing window ${bucketLabel ?? ""} live. Highest expectancy bucket — sniper-rate on every sweep.`;
    case "workhorse":
      return `Workhorse live in ${bucketLabel ?? ""}. Conservative variant — depth filter required.`;
    case "volume":
      return `Volume Fade live in ${bucketLabel ?? ""}. No depth filter — trade fast but cap losses hard.`;
    default:
      return `Window active.`;
  }
};

export function evaluateStrategies(state: DeskState): ActiveRec[] {
  const recs: ActiveRec[] = [];

  for (const s of STRATEGIES) {
    let status: ActiveRec["status"] = "DORMANT";
    let reasoning = "";
    let confidenceNow = s.confidence;

    if (!state.isWeekday) {
      recs.push({
        strategy: s, status: "DORMANT",
        reasoning: "Weekend — futures market closed.",
        confidenceNow: 0,
      });
      continue;
    }

    const inActive = s.buckets.some(
      b => state.ukMinuteOfDay >= b.start && state.ukMinuteOfDay < b.end
    );
    const inDead = s.excludeBuckets?.some(
      b => state.ukMinuteOfDay >= b.start && state.ukMinuteOfDay < b.end
    );
    const minutesToNext = Math.min(
      ...s.buckets.map(b => b.start - state.ukMinuteOfDay).filter(d => d > 0).concat([Infinity])
    );

    if (inDead) {
      status = "DEAD_ZONE";
      reasoning = "Documented dead zone (avg PF < 0.7). Wait it out.";
      confidenceNow = 0;
    } else if (inActive) {
      status = "ACTIVE";
      const bucket = s.buckets.find(b => state.ukMinuteOfDay >= b.start && state.ukMinuteOfDay < b.end);
      reasoning = reasoningById(s.id, bucket?.label);
    } else {
      status = "DORMANT";
      if (minutesToNext === Infinity || minutesToNext > 60) {
        reasoning = "No upcoming window in the next hour.";
        confidenceNow = Math.round(s.confidence * 0.4);
      } else if (minutesToNext <= 15) {
        status = "PRIMED";
        reasoning = `Window opens in ${minutesToNext} minutes — get ready.`;
      } else {
        reasoning = `Next window in ${minutesToNext} minutes.`;
        confidenceNow = Math.round(s.confidence * 0.6);
      }
    }

    if (state.rvRegime === "LOW" && s.byRegimeLow.n < 30) {
      reasoning += " ⚠ LOW-vol regime: small sample (<30 triggers in this regime), edge is provisional.";
      confidenceNow = Math.max(0, confidenceNow - 8);
    }

    if (state.recentStops && state.recentStops >= 2) {
      reasoning += ` Two stops already today — cool off.`;
      confidenceNow = Math.round(confidenceNow * 0.5);
      if (state.recentStops >= 3) {
        reasoning = "Three losing trades in session. Hard rule: flat, day done.";
        confidenceNow = 0;
      }
    }

    recs.push({ strategy: s, status, reasoning, confidenceNow });
  }

  return recs;
}

/** Get the headline recommendation: which one to focus on right now.
 *  Prefer strategies in this order: sniper > prime > fixing > workhorse > volume,
 *  among those that are ACTIVE, weighted by confidence × expectancy. */
export function topRecommendation(recs: ActiveRec[]): ActiveRec | null {
  const active = recs.filter(r => r.status === "ACTIVE" && r.confidenceNow > 0);
  if (active.length === 0) return null;

  // Score = confidence × per-trade expectancy × category multiplier
  const categoryWeight: Record<Strategy["category"], number> = {
    rare: 1.2, selective: 1.1, core: 1.0, volume: 0.7,
  };

  return active.reduce((best, cur) => {
    const score = (rec: ActiveRec) =>
      rec.confidenceNow * rec.strategy.expectancyPerTrade * categoryWeight[rec.strategy.category];
    return score(cur) > score(best) ? cur : best;
  });
}

// Live recommendation logic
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
  ukMinuteOfDay: number;     // 0..1439
  isWeekday: boolean;
  rvRegime?: "HIGH" | "LOW";  // optional live regime — if unknown, neutral
  recentStops?: number;       // session-level stop count
}

/**
 * Determine the active state for each strategy given the current desk state.
 * - ACTIVE = trigger window open + all preconditions met
 * - PRIMED = window opens within 15 minutes
 * - DORMANT = outside window but tradeable elsewhere
 * - DEAD_ZONE = explicitly excluded time bucket
 */
export function evaluateStrategies(state: DeskState): ActiveRec[] {
  const recs: ActiveRec[] = [];

  for (const s of STRATEGIES) {
    let status: ActiveRec["status"] = "DORMANT";
    let reasoning = "";
    let confidenceNow = s.confidence;

    if (!state.isWeekday) {
      status = "DORMANT";
      reasoning = "Weekend — futures market closed.";
      confidenceNow = 0;
      recs.push({ strategy: s, status, reasoning, confidenceNow });
      continue;
    }

    // Check if current minute is in any active bucket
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
      reasoning = "In one of the documented dead zones (avg PF < 0.7). Wait.";
      confidenceNow = 0;
    } else if (inActive) {
      status = "ACTIVE";
      const bucket = s.buckets.find(b => state.ukMinuteOfDay >= b.start && state.ukMinuteOfDay < b.end);
      if (s.id === "fixing") {
        reasoning = `Fixing window open (${bucket?.label}). Watch for spread-widening sweeps; PF 6.37 here.`;
      } else if (s.id === "prime") {
        reasoning = `Prime bucket ${bucket?.label} active. Wait for the 1→2 spread widen + restock-side depth ≥ 1.5×.`;
      } else {
        reasoning = `Live in ${bucket?.label}. Workhorse trigger valid; expect 1–2 setups in this slot.`;
      }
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

    // Regime adjustment
    if (state.rvRegime === "LOW" && s.byRegimeLow.n < 30) {
      reasoning += " ⚠ LOW-vol regime: small sample (<30 triggers in this regime), edge is provisional.";
      confidenceNow = Math.max(0, confidenceNow - 8);
    }

    // Stop-out de-rating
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

/** Get the headline recommendation: which one to focus on right now. */
export function topRecommendation(recs: ActiveRec[]): ActiveRec | null {
  const active = recs.filter(r => r.status === "ACTIVE");
  if (active.length === 0) return null;
  // Prefer highest confidence-now × strategy expectancy
  return active.reduce((a, b) =>
    (a.confidenceNow * a.strategy.expectancyPerTrade) >
    (b.confidenceNow * b.strategy.expectancyPerTrade) ? a : b
  );
}

import { NextResponse } from "next/server";
import { fetchTAS, isLiveConfigured } from "@/lib/api";
import { analyzeStream } from "@/lib/stream-analyzer";

export const dynamic = "force-dynamic";

export async function GET() {
  const configured = isLiveConfigured();
  if (!configured) {
    return NextResponse.json({ configured: false });
  }

  // Use today's date in UK time (YYYY-MM-DD)
  const ukDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());

  const result = await fetchTAS(ukDate);
  if (!result.ok) {
    return NextResponse.json({
      configured: true,
      lastFetch: result.fetchedAt,
      lastResult: { ok: false, source: result.source, count: 0, error: result.error },
    });
  }

  const analysis = analyzeStream(result.rows);
  return NextResponse.json({
    configured: true,
    lastFetch: result.fetchedAt,
    lastResult: {
      ok: true,
      source: result.source,
      count: result.count,
      triggers: analysis.triggers,
      fills: analysis.fills,
      wins: analysis.wins,
      pnl: analysis.pnlPerLot,
      diagnostics: analysis.diagnostics,
    },
  });
}

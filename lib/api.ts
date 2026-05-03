// ============================================================================
// HERTSHTEN API ADAPTER
// ============================================================================
//
// IMPORTANT — READ BEFORE DEPLOYING
// ----------------------------------------------------------------------------
// The Hertshten API requires DUAL authentication:
//   1. JWT bearer token (~30 day expiry)
//   2. Microsoft SSO session cookies (~24 hr expiry, requires browser 2FA)
//
// On Vercel serverless functions, the 24-hour cookie refresh CANNOT be
// completed automatically — the 2FA flow needs a real browser session with
// Microsoft Authenticator. This means:
//
//   • Run a LOCAL agent on a machine with browser/2FA access. It refreshes
//     the cookies daily via Selenium and PUSHES them to Vercel via env vars.
//   • Or run this dashboard ENTIRELY LOCALLY (npm run dev) where the cookies
//     and token live on disk in session_cookies.pkl / .env.local.
//
// For the live demo / Vercel build, this adapter returns the embedded
// 22-session backtest data. To enable live API, set env:
//
//   HERTSHTEN_API_BASE   = "https://qh-api.corp.hertshtengroup.com/api"
//   HERTSHTEN_JWT        = "<bearer token from POST /api/token/>"
//   HERTSHTEN_COOKIES    = "sessionid=...; csrftoken=..."   (semicolon-separated)
//   HERTSHTEN_PRODUCT    = "SONZ26"   // outright; spreads also supported per docs
//
// The documented products are SPREADS (SONZ25-H26 etc.). The outright product
// code "SONZ26" may or may not work — verify with your desk before relying on
// it for SONZ26 outright data.
// ----------------------------------------------------------------------------

export interface TickRow {
  timestamp: number;
  bidSize: number;
  bestBid: number;
  bestAsk: number;
  askSize: number;
  price: number;
  qty: number;
  buyerId: number;
  sellerId: number;
  millisecond: number;     // microseconds in source per our analysis of the CSV
  oi: number;
  tradeType: 1 | -1 | 0;
}

export interface FetchResult {
  ok: boolean;
  source: "live" | "embedded";
  rows: TickRow[];
  count: number;
  error?: string;
  fetchedAt: string;
}

const API_BASE   = process.env.HERTSHTEN_API_BASE;
const API_JWT    = process.env.HERTSHTEN_JWT;
const API_COOKIES = process.env.HERTSHTEN_COOKIES;
const PRODUCT    = process.env.HERTSHTEN_PRODUCT ?? "SONZ26";

export function isLiveConfigured(): boolean {
  return Boolean(API_BASE && API_JWT && API_COOKIES);
}

/**
 * Fetch time-and-sales data for a single date from the Hertshten API.
 * Falls back gracefully — caller decides what to do with !ok.
 */
export async function fetchTAS(date: string): Promise<FetchResult> {
  const fetchedAt = new Date().toISOString();

  if (!isLiveConfigured()) {
    return {
      ok: false,
      source: "embedded",
      rows: [],
      count: 0,
      error: "Live API not configured. Set HERTSHTEN_API_BASE, HERTSHTEN_JWT, HERTSHTEN_COOKIES.",
      fetchedAt,
    };
  }

  try {
    const url = new URL(`${API_BASE}/tas`);
    url.searchParams.set("products", PRODUCT);   // PLURAL per API docs
    url.searchParams.set("dates", date);

    const res = await fetch(url, {
      headers: {
        "Authorization": `Bearer ${API_JWT}`,
        "Cookie": API_COOKIES!,
        "Accept": "application/json",
      },
      cache: "no-store",
    });

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return {
        ok: false, source: "live", rows: [], count: 0, fetchedAt,
        error: "Got HTML — session cookies have expired. Re-run browser_auth.py and update HERTSHTEN_COOKIES env var.",
      };
    }

    const json = await res.json();
    // Response keys are "{PRODUCT}_{DDMmmYY}" — grab the first
    const firstKey = Object.keys(json)[0];
    const payload = json[firstKey];

    if (payload?.status !== "Success!") {
      return {
        ok: false, source: "live", rows: [], count: 0, fetchedAt,
        error: payload?.status ?? `Unexpected response: ${JSON.stringify(payload).slice(0, 200)}`,
      };
    }

    const cols: string[] = payload.columns;
    const data: number[][] = payload.DATA;

    const idx = (col: string) => cols.indexOf(col);
    const rows: TickRow[] = data.map(r => ({
      timestamp:   r[idx("Timestamp")],
      bidSize:     r[idx("Bid.Size")],
      bestBid:     r[idx("Best.Bid")],
      bestAsk:     r[idx("Best.Ask")],
      askSize:     r[idx("Ask.Size")],
      price:       r[idx("Trade.Price")],
      qty:         r[idx("Trade.Volume")],
      buyerId:     r[idx("Buyer.ID")],
      sellerId:    r[idx("Seller.ID")],
      millisecond: r[idx("millisecond")],
      oi:          r[idx("OI")],
      tradeType:   r[idx("Trade.Type")] as 1 | -1 | 0,
    }));

    return { ok: true, source: "live", rows, count: rows.length, fetchedAt };
  } catch (err: any) {
    return {
      ok: false, source: "live", rows: [], count: 0, fetchedAt,
      error: `Fetch error: ${err?.message ?? String(err)}`,
    };
  }
}

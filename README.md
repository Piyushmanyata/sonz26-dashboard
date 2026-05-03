# edge.desk — SONZ26

A scalper's dashboard for SONIA 3M Z26 futures. Three statistically-validated
fade strategies, 22-session backtest, live recommendation engine, optional
Hertshten API integration.

## What this is

Quantitative microstructure analysis of 141,769 ticks across 22 sessions
(2026-03-16 → 2026-04-29) compressed into a one-page playbook the trader
can read in 30 seconds before a session.

The tape characterization is brutal: SONZ26 trades absorption-heavy.
93.6% of ticks sit at one-tick spread, flow runs are sticky but price
barely moves, momentum-follow strategies bleed. **Every edge here is a fade.**

## The three strategies

All numbers net of $1.70/lot round-turn cost, with revised slippage-aware
sizing: `lots = floor(300 / ((stop_t + 1) × 17)) = 5 lots @ 2t stop`.

| # | Strategy | n | WR | PF | $/trade | Total | +sess | Worst | Conf |
|---|---|---|---|---|---|---|---|---|---|
| S1 | Fixing Window Fade | 95 | 89.5% | 6.37 | +$57.71 | +$5,482 | 18/19 | −$383 | 78 |
| S2 | Prime-Time Fade    | 117 | 87.2% | 3.01 | +$44.53 | +$5,210 | 18/19 | −$26  | 84 |
| S3 | Workhorse Fade     | 359 | 77.4% | 1.64 | +$23.23 | +$8,338 | 18/22 | −$272 | 76 |

Common trigger: spread widens 1→2 ticks after a signed aggressor; passive
limit on the side just consumed; stop 2t, target 1t, time stop 120s.

The differentiators are time-of-day buckets and depth-confluence filter:

- **Fixing Window** — only trades 16:00–16:30 UK. No depth filter (volume
  is so heavy at the fix that the absorption mechanic dominates). Highest
  expectancy per trade, but rarest setup.
- **Prime-Time** — five buckets only (09:30, 10:30, 13:30, 16:00, 16:30),
  with the 1.5× depth filter on the restocking side. Best PF/n trade-off.
- **Workhorse** — all session hours minus three documented dead zones
  (10:00–10:30, 12:00–12:30, 13:00–13:30), with depth filter. Most
  triggers, smallest edge per trigger, largest total contribution.

## Local development

```bash
npm install
cp .env.example .env.local   # optional — only needed for live API
npm run dev
```

Open http://localhost:3000.

The dashboard runs fully without the live API — all backtest data is embedded
in `data/strategies.json` and `data/sessions.json`. The live tape panel will
show a "not configured" state until you set the env vars below.

## Live Hertshten API integration — the 2FA problem

The Hertshten API requires **dual authentication**:

1. **JWT bearer token** (~30 day expiry) — obtainable via
   `POST /api/token/` with username/password
2. **Microsoft SSO session cookies** (~24 hour expiry) — only obtainable by
   completing a real Microsoft 2FA flow in a browser

**On Vercel serverless, automating the 2FA flow is not possible** — there's
no place to plug in Microsoft Authenticator. You have two paths:

### Path A — local-only (simplest)

Run `npm run dev` on your trading workstation. Set env vars in `.env.local`.
Refresh cookies daily via the `browser_auth.py` script from the original
Hertshten docs. Don't deploy anywhere.

### Path B — local cookie-refresh agent + Vercel deploy

Run a small daemon on a local machine that:
1. Wakes up every ~20 hours
2. Runs `browser_auth.py` (Selenium + 2FA approval)
3. Reads the resulting `session_cookies.pkl`
4. Pushes the cookies to Vercel as env vars via the Vercel CLI:
   ```bash
   vercel env rm HERTSHTEN_COOKIES production --yes
   echo "sessionid=...; csrftoken=..." | vercel env add HERTSHTEN_COOKIES production
   vercel redeploy --prod
   ```

The dashboard fetches today's tape on-demand via `/api/tas/today` and
re-analyzes it through the same trigger logic that built the backtest.

### Caveat on product codes

The Hertshten docs document SONIA **spreads** (`SONZ25-H26`, `SONH26-M26`,
etc.). The outright product code `SONZ26` may or may not work — the API
adapter will return a clear error if it doesn't. Verify the correct code
with your desk and update `HERTSHTEN_PRODUCT` accordingly.

## Deploy to Vercel

```bash
# Install Vercel CLI if you don't have it
npm i -g vercel

# From the project root
vercel login
vercel             # first deploy → preview URL
vercel --prod      # promote to production

# Set env vars (when ready for live API)
vercel env add HERTSHTEN_API_BASE production
vercel env add HERTSHTEN_JWT production
vercel env add HERTSHTEN_COOKIES production
vercel env add HERTSHTEN_PRODUCT production
```

Or import the GitHub repo at https://vercel.com/new and configure env vars
through the web dashboard.

## Push to GitHub

```bash
# From the project root, after `git init`
git remote add origin git@github.com:YOUR_USERNAME/sonz26-dashboard.git
git branch -M main
git push -u origin main
```

## Project structure

```
app/
  globals.css            — fonts, paper-grain texture, recharts overrides
  layout.tsx             — root layout
  page.tsx               — composes all components
  api/tas/today/route.ts — live API endpoint (GET)
components/
  Header.tsx             — top bar with UK time, session status
  StrategyCard.tsx       — main strategy display unit (×3)
  RecommendationPanel.tsx — live "what to take now" panel
  PerformanceChart.tsx   — cumulative P&L equity curves
  TODHeatmap.tsx         — when each strategy is active across the day
  SampleFacts.tsx        — rung-1 tape characterization summary
  LiveTapePanel.tsx      — Hertshten API status + diagnostics
  ui/                    — ConfidenceRing, StatusBadge, MetricStack
lib/
  strategies.ts          — Strategy[] with full 10-field specs + backtest data
  recommendation.ts      — evaluates current state, returns ACTIVE/PRIMED/DORMANT
  api.ts                 — Hertshten adapter (JWT + cookies)
  stream-analyzer.ts     — incremental backtest on new tape
  format.ts              — number/time formatters
data/
  strategies.json        — backtest stats per strategy + per-session P&L
  sessions.json          — 22-session OHLC, RV, regime
```

## Doctrine the dashboard enforces

- **Three losers, day done.** Hard rule. Surfaced in the UI when triggered.
- **Risk does not scale up.** Always 5 lots × 2t stop = $300 cap nominal,
  $432 cap with 1t adverse slip.
- **Targets only tighten.** Stops only move toward break-even, never away.
- **Pick. Defend.** No A/B options. The recommendation engine picks one.

## Known limitations

- 22 sessions is a small sample. PFs ≥ 2 should be treated as upper bounds;
  PFs near 1.3 are at the inclusion floor and decay-sensitive.
- The 16:00–16:30 fixing-window bucket carries 24% of total backtest P&L.
  If LSEG fixing protocol changes timing, the global edge will be impacted.
- The dataset's mid-sample regime shift (5-min RV decayed roughly in half)
  is not yet modeled as a regime filter — strategies trade both regimes
  uniformly. The LOW-vol bucket per strategy is small (n=27 to n=32).
- Live API integration depends on the local cookie-refresh agent pattern.
  No agent ⇒ embedded data only.

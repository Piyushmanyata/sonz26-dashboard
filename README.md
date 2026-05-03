# edge.desk — SONZ26

Five validated fade strategies for SONIA 3M Z26 futures, packaged as a
production-ready Next.js dashboard with live tape integration.

## What changed in v0.2

- Added **Sniper Fade** (PF 2.18, n=449, **88/100 confidence — the new flagship**)
- Added **Volume Fade** for high-frequency days (PF 1.41, n=957, ~44 trades/day)
- Re-ranked playbook by category: Core / Selective / Rare / Volume
- Updated chart, heatmap, and live-tape panel for 5 strategies

## The five strategies

All numbers net of $1.70/lot RT cost, sizing `floor(300 / ((stop_t + 1) × 17))`.

| # | Strategy | n | WR | PF | $/trade | Total | +sess | Worst | Trades/day | Conf |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **Sniper Fade** | 449 | 80.4% | **2.18** | +$33.30 | **+$14,968** | **21/22** | −$102 | 20.4 | **88** |
| 2 | Prime-Time Fade | 117 | 87.2% | 3.01 | +$44.53 | +$5,210 | 18/19 | −$26  | 5.3  | 84 |
| 3 | Fixing Window | 95 | 89.5% | 6.37 | +$57.71 | +$5,482 | 18/19 | −$383 | 4.3  | 78 |
| 4 | Workhorse Fade | 359 | 77.4% | 1.64 | +$23.23 | +$8,338 | 18/22 | −$272 | 16.3 | 76 |
| 5 | Volume Fade | 957 | 73.2% | 1.41 | +$16.40 | **+$15,665** | 19/22 | −$1,377 | **43.5** | 64 |

Common trigger: spread widens 1→2 ticks after a signed aggressor; passive
limit on the side just consumed; stop 2t, target 1t, time stop 120s.

The differentiators are time-of-day buckets, depth filter, and dedupe interval.

## Choosing which to trade

- **Sniper** is your default. Highest PF×n product. 8 strong buckets, no depth
  filter, dedupe 15s.
- **Prime-Time** when you want extra confluence — 5 buckets only, 1.5× depth filter.
  Trades less, hits harder.
- **Fixing Window** is a sniper inside the 16:00 fix. Specialty setup.
- **Workhorse** is the conservative all-day variant with depth filter. Use when
  you want to be active across the whole session at lower risk.
- **Volume** is for boredom days. Maximum activity, tightest margins. Pull at first sign of trouble: any -$500 day cuts size to 3 lots; any -$1000 day retires the strategy until backtested again.

**Don't trade them all at once unless you understand the overlap.** Sniper, Workhorse, and Volume share the same trigger — a single sweep can fire 3 of them simultaneously. The dashboard surfaces this so you don't double-count.

## Local development

```bash
npm install
cp .env.example .env.local   # optional — only needed for live API
npm run dev
```

Open http://localhost:3000.

The dashboard runs fully without the live API — all backtest data is embedded.
The live tape panel will show "not configured" until env vars are set.

## Live Hertshten API integration — the 2FA problem

The Hertshten API requires **dual authentication**:

1. **JWT bearer token** (~30 day expiry)
2. **Microsoft SSO session cookies** (~24 hr expiry, requires browser 2FA)

**On Vercel serverless, automating the 2FA flow is not possible.** Two paths:

### Path A — local-only

Run `npm run dev` on your trading workstation. Set env vars in `.env.local`.
Refresh cookies daily via `browser_auth.py`.

### Path B — local cookie-refresh agent + Vercel deploy

Run a daemon on a local machine that:
1. Wakes up every ~20 hours
2. Runs `browser_auth.py` (Selenium + 2FA approval)
3. Reads the resulting `session_cookies.pkl`
4. Pushes the cookies to Vercel:
   ```bash
   vercel env rm HERTSHTEN_COOKIES production --yes
   echo "sessionid=...; csrftoken=..." | vercel env add HERTSHTEN_COOKIES production
   vercel redeploy --prod
   ```

### Caveat on product codes

Documented Hertshten products are SONIA **spreads** (`SONZ25-H26`, etc.). The
outright code `SONZ26` may or may not work — verify with your desk and update
`HERTSHTEN_PRODUCT` accordingly.

## Deploy to Vercel

```bash
npm i -g vercel
vercel login
vercel
vercel --prod
```

Or import the GitHub repo at https://vercel.com/new — Next.js auto-detected.

For live API:
```bash
vercel env add HERTSHTEN_API_BASE production
vercel env add HERTSHTEN_JWT production
vercel env add HERTSHTEN_COOKIES production
vercel env add HERTSHTEN_PRODUCT production
```

## Push to GitHub

```bash
git remote add origin git@github.com:YOUR_USERNAME/sonz26-dashboard.git
git push -u origin main
```

The .env.local file is **gitignored** — your token will not be pushed. Verify:
```bash
git check-ignore .env.local   # should print: .env.local
```

## Project structure

```
app/
  globals.css            — fonts, paper-grain, recharts overrides
  layout.tsx
  page.tsx               — composes 5 strategy cards in 2+3 grid
  api/tas/today/route.ts — live API endpoint
components/
  Header.tsx             — top bar with UK time + session status
  StrategyCard.tsx       — main strategy display unit (×5)
  RecommendationPanel.tsx — live "what to take now"
  PerformanceChart.tsx   — 5 cumulative equity curves
  TODHeatmap.tsx         — 5×21 grid of active/dormant cells
  SampleFacts.tsx        — rung-1 tape characterization
  LiveTapePanel.tsx      — Hertshten API status + 5-strategy diagnostics
  ui/                    — ConfidenceRing, StatusBadge, MetricStack
lib/
  strategies.ts          — Strategy[] with full specs (5 strategies)
  recommendation.ts      — evaluates state, returns ACTIVE/PRIMED/DORMANT
  api.ts                 — Hertshten adapter (JWT + cookies)
  stream-analyzer.ts     — incremental backtest for all 5 strategies
  format.ts
data/
  strategies.json        — backtest data per strategy + per-session P&L
  sessions.json          — 22-session OHLC, RV, regime
```

## Doctrine the dashboard enforces

- **Three losers, day done.** Hard rule.
- **Risk does not scale up.** Always 5 lots × 2t stop = $300 nominal cap.
- **Targets only tighten.** Stops only move toward break-even.
- **Volume Fade has its own kill switch.** Cut size after −$500, retire after −$1,000.

## Known limitations

- 22 sessions is a small sample. PFs ≥ 2 should be treated as upper bounds.
- The 16:00–16:30 bucket carries 24% of total backtest P&L. Protect it.
- Mid-sample regime shift (5-min RV halved) not yet a regime filter.
- Live API depends on the local cookie-refresh agent pattern.
- Sniper, Workhorse, and Volume share the same trigger — running all three
  simultaneously triple-counts most setups. **Pick. Defend.**

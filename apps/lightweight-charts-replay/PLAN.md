# Lightweight Charts Replay: PLAN

## Goal

Build `apps/lightweight-charts-replay/`, a single-user Next.js + Bun app, live on Vercel. The visitor picks a ticker and replays its real daily candles bar by bar on a [TradingView Lightweight Charts](https://github.com/tradingview/lightweight-charts) chart. They switch the series between candles, line and area, add an SMA and a volume pane, read OHLCV from the crosshair, and drop "what would you have done" buy and sell markers on the replay. Markers only: no trading, no money, no advice.

Source: bookmark https://x.com/heynavtoor/status/2051192535998173601. Repo https://github.com/tradingview/lightweight-charts, docs https://tradingview.github.io/lightweight-charts/.

## Research (checked 2026-12-22)

- Repo: ~18,443 stars, Apache-2.0, last push 2026-12-18. npm `lightweight-charts` 5.4.0 (latest tag), Apache-2.0.
- v5 API used: `createChart`, `chart.addSeries(CandlestickSeries | LineSeries | AreaSeries | HistogramSeries, options, paneIndex)` (the volume histogram goes in pane 1), `createSeriesMarkers(series, markers)`, `chart.subscribeCrosshairMove`. Apache-2.0 asks for the license and notice to be kept: the app keeps the library's default TradingView attribution link on the chart and credits it in the README.
- Data: Yahoo Finance's public chart endpoint (`https://query1.finance.yahoo.com/v8/finance/chart/AAPL?range=1y&interval=1d`) answered with real daily bars and no key on 2026-12-22 (AAPL `regularMarketPrice` 341.54). It sends no CORS header, so the app calls it from a Next route handler, never from the browser. It is an unofficial, undocumented endpoint and can change or block, hence the bundled fallback. Stooq's CSV endpoint answered a JavaScript bot check, so it is not used.
- Guesses (label them in the UI where relevant): the endpoint stays up and unrate-limited at demo traffic; a 2 year range is enough bars for a 50 bar SMA plus a replay.

## What is live and what is not

- Live: each ticker's daily OHLCV comes from the Yahoo chart endpoint through `GET /api/bars?ticker=`, cached with `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`.
- Bundled sample: cached real daily bars for 6 tickers (AAPL, MSFT, NVDA, TSLA, SPY, KO) in `data/sample/<TICKER>.json`, with their fetch date, produced by the same code. Shown, labelled SAMPLE, when the live call fails or the ticker is not one of the six. The page is never blank.
- Scripted: replay speed (0.5x, 1x, 2x, 5x, 20x steps) and the buy/sell markers. A marker records the bar and its close price; the app shows the marker list and a "paper P&L if you had followed these" line computed from the markers only, labelled "not trading, not advice".
- Out of scope: intraday data, real orders, accounts, saved history, any key, other indicators beyond SMA, drawing tools. Zero secrets.

## Single-user MVP

1. Ticker form (default `AAPL`) plus 6 quick-picks; a clear error for an unknown symbol. Symbols validated against `^[A-Z.\-]{1,10}$` before any outbound call.
2. Replay engine: a start bar (default: 120 bars before the end), Play, Pause, Step, Reset, a speed selector and a scrubber. Only bars up to the replay cursor are drawn; the visible range follows the cursor.
3. Series toggle: Candles, Line (close), Area (close). Switching keeps the cursor, markers and crosshair.
4. SMA overlay with a period input (default 20) computed from the revealed bars only (no look ahead).
5. Volume pane: a histogram in a second pane (pane index 1), coloured up and down.
6. Crosshair readout: date, open, high, low, close, volume and SMA of the hovered bar in a fixed readout strip.
7. "What would you have done" markers: Buy and Sell buttons stamp an arrow marker on the current bar (`createSeriesMarkers`), a side list shows each marker with date and price and an Undo, plus the paper P&L line. Markers clear on ticker change.
8. Badge LIVE or SAMPLE with the fetch time and the last bar's date; a plain line saying where the data comes from and the not-advice disclaimer.
9. Look and feel: a trading-desk replay console, dark charcoal with one amber accent, tabular mono figures, the chart taking most of the screen with a slim control rail, not the usual cards grid.

## Acceptance criteria

1. The live URL loads with AAPL, shows candles, and Play advances the bars (bar count rises over time).
2. A second ticker (MSFT or NVDA) loads its own bars and a different last date or price range.
3. Candle, Line and Area each render and keep the cursor; the SMA line and the volume pane are visible.
4. The crosshair readout shows OHLCV for the hovered bar and matches the data for that bar (test on the sample).
5. Buy and Sell create markers at the cursor bar; the paper P&L equals the unit-tested value for a known marker set.
6. A forced API failure (`?force=sample` or a bad upstream) shows the SAMPLE badge, never a blank page.
7. Unit tests (`bun test`): SMA with no look ahead, bar parsing and null-bar dropping from the Yahoo shape, the P&L calculation, symbol validation.
8. No key needed; no em or en dashes anywhere; no media committed.

## Tasks

1. Scaffold `apps/lightweight-charts-replay/` with Bun, Next.js App Router, TypeScript, Tailwind; write `bunfig.toml` with `minimumReleaseAge = 259200` before the first install; add `lightweight-charts` pinned (if 5.4.0 is under the 3 day age gate, use the newest older one).
2. `src/lib/bars.ts` (Yahoo parsing, validation), `src/lib/indicators.ts` (SMA), `src/lib/pnl.ts`, `src/app/api/bars/route.ts` (fetch, fallback, cache headers).
3. `scripts/build-sample.ts` writes `data/sample/*.json` from real fetches.
4. UI: chart component (client only), control rail, readout strip, marker list.
5. Tests as above, README (live vs scripted, data source and its fragility, Apache-2.0 credit to TradingView and the bookmark, how to run), `.env.example` not needed.
6. Fallback if Yahoo blocks Vercel's IPs on first deploy: keep the route, serve the sample for all six tickers and say so on the page and in the README; no key-based API is added without asking.

## Screenshot proof requirements

Hosted off-repo, commit no media: (1) AAPL mid-replay with candles, SMA, volume pane and crosshair readout, (2) the same replay as line and as area, (3) a second ticker with markers and the P&L line, (4) the SAMPLE fallback state.

## Stack and env

Bun, Next.js App Router, TypeScript, Tailwind, `lightweight-charts`. Vercel project root directory `apps/lightweight-charts-replay`. No env vars.

## Build instructions

Build only in `apps/lightweight-charts-replay/`, plus moving bookmark `2051192535998173601` (slug `lightweight-charts-replay`) to `built` in `tracking/seen-bookmarks.json`. One PR to `main`. Do not create a GitHub repo, do not edit the README Live demos table in the build PR (a separate commit adds the row after deploy), do not touch sibling apps. No em dashes or en dashes anywhere you write. If a link fails, use this PLAN.

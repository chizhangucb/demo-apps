# vectorbt-grid-lab

Source: polakowo/vectorbt (10.3K stars, license "Apache 2.0 with Commons Clause", HEAD 44f994f on master, 2026-12-24). Bookmark: @heynavtoor's "10 free GitHub repos" post, https://x.com/heynavtoor/status/2051192535998173601. The Commons Clause means no code is copied: this is a fresh recreation of the idea (sweep a whole parameter grid of a strategy at once, show it as a heatmap, drill into one cell). Credit the vectorbt authors on the page and in the README.

## Goal

Pick a ticker and a moving-average crossover strategy; the page backtests every fast/slow window pair at once into a return heatmap; click a cell to see that pair's equity curve against buy and hold.

## Live vs scripted

- Live: the whole sweep runs in the browser in TypeScript (no server, no key) on every control change.
- Scripted: prices are a fixed snapshot (`data/prices.json`, ~5 years of daily adjusted closes for 10 tickers, built by `scripts/build-prices.ts`). The page says so with an "as of" date. Nothing is fetched at runtime.

## Model (stated on the page)

- Signal: fast MA above slow MA means hold, otherwise flat (long only) or short (long/short). MA is SMA or EMA.
- No look ahead: the signal at close of bar t sets the position for bar t+1.
- Fee: basis points charged on each position change (default 5).
- Metrics per pair: total return, annualized Sharpe (252 days, zero risk-free), max drawdown, trade count. Heatmap colours one of: total return, Sharpe, return minus buy and hold.
- Grid: fast 2..40, slow 5..120, every pair with fast < slow (about 4.4K pairs). SMA via prefix sums, EMA via recursion, so each pair costs one pass over about 1.25K bars.

## Single-user MVP

1. Ticker chips (10 presets, default SPY) and strategy controls: MA type (SMA, EMA), side (long only, long/short), fee (bps), heatmap metric.
2. Heatmap on canvas: x fast window, y slow window, diverging colour scale centred on zero (or on buy and hold for the excess metric), legend with min and max, best cell marked, hover readout (fast, slow, value). Sweep time in ms shown.
3. Click a cell (or arrow keys on a focused heatmap) to select a pair; "best pair" button jumps to the top cell.
4. Detail panel for the selected pair: equity curve vs buy and hold (SVG), with buy and sell markers faint on the price; stats row: total return, Sharpe, max drawdown, trades, vs buy and hold.
5. A line that says it is in-sample (the best cell is the best on the data it was fit on) and "Not investment advice"; credit line to vectorbt.
6. Look and feel: a quant lab notebook, off-white paper, ink text, one teal accent, mono figures, the heatmap large on the left and the detail on the right. Not a cards grid.

## Out of scope

Live prices, other indicators, optimization beyond the grid, walk-forward, accounts, saved state.

## Acceptance criteria

1. The page loads with SPY and a full heatmap, and the sweep finishes in under 1 second on a laptop.
2. Changing ticker, MA type, side or metric changes the heatmap; clicking a cell changes the detail panel.
3. Unit tests (`bun test`): SMA and EMA against hand-computed values, no look ahead (a signal flip on bar t cannot change the return of bar t), a known tiny series gives the exact hand-computed return, fee accounting, the grid has the expected pair count, the sweep value for one pair equals the single-pair backtest.
4. The detail panel's final equity for the selected cell equals the heatmap value for it.
5. No key needed; no em or en dashes anywhere; no media committed.
6. The deployment from main (Vercel root `apps/vectorbt-grid-lab`) serves the page.

## Tasks

1. Scaffold with `bunx create-vite` (React, TypeScript), Tailwind, shadcn/ui for controls; write `bunfig.toml` with `minimumReleaseAge = 259200` before the first install.
2. `scripts/build-prices.ts`: Yahoo chart endpoint, 5y daily adjusted closes for the 10 presets, written to `data/prices.json` (imported at build).
3. `src/lib/backtest.ts` (MAs, positions, equity, metrics), `src/lib/sweep.ts` (the grid), with the tests above.
4. UI: controls, heatmap canvas, detail panel, footer.
5. README (live vs scripted, model, credit and license note, how to run), `AGENTS.md`.

## Stack

Vite + React + TypeScript + Tailwind + shadcn/ui, Bun. Rationale: a pure client-side demo needs no server; Vite builds to static files Vercel serves directly.

## Deferred

Other indicators (RSI, breakout), walk-forward split, a web worker for bigger grids, custom ticker upload.

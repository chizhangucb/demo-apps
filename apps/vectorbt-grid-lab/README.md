# vectorbt-grid-lab (Grid Lab)

Pick a ticker and a moving-average crossover strategy; the page backtests every fast/slow window pair at once (3,858 pairs, fast 2..40, slow 5..120) into a heatmap. Click a cell to see that pair's equity curve against buy and hold.

- **Live:** the whole sweep runs in your browser in TypeScript on every control change (about 15 to 50 ms). No server, no key.
- **Scripted:** prices are a fixed snapshot, `data/prices.json` (5 years of daily adjusted closes for 10 tickers, Yahoo Finance, as of 2026-12-24). Nothing is fetched at runtime. Refresh with `bun scripts/build-prices.ts`.
- **Model:** hold while fast MA > slow MA (long/short flips short below); SMA or EMA; the signal at a close trades the next bar (no look ahead); fee in bps on each position change; Sharpe from daily returns, 252 days, zero risk-free. The best cell is in-sample, so it says little about the future. Not investment advice.

## Run

```
bun install
bun run dev      # http://localhost:5173
bun test         # engine tests
bun run build
```

## Credit

The idea (sweep a parameter grid in one vectorised pass, heatmap it, drill into a cell) is from [vectorbt](https://github.com/polakowo/vectorbt) by Oleg Polakow and contributors, Apache 2.0 with Commons Clause. This is a fresh TypeScript recreation: no vectorbt code is copied or used. Bookmark: https://x.com/heynavtoor/status/2051192535998173601.

# Replay Desk (lightweight-charts-replay)

Replay real daily candles one bar at a time on [TradingView Lightweight Charts](https://github.com/tradingview/lightweight-charts) (Apache-2.0, v5). Pick a ticker, press Play, switch between candles, line and area, add an SMA and a volume pane, read OHLCV from the crosshair, and drop "what would you have done" buy and sell markers. Markers only: no trading, no accounts, not investment advice.

Source: https://x.com/heynavtoor/status/2051192535998173601

## What is live and what is scripted

- Live: daily bars (2 years) for any ticker come from Yahoo Finance's public chart endpoint, fetched server side by `GET /api/bars?ticker=` and cached for an hour (`s-maxage=3600`). It needs no key. The endpoint is unofficial and can change or block, and the app has no control over that.
- Bundled sample: `data/sample/{AAPL,MSFT,NVDA,TSLA,SPY,KO}.json`, real daily bars with their fetch time, built by `bun run scripts/build-sample.ts`. Shown with a SAMPLE badge when the live call fails, with "Use the bundled sample instead", or with `?force=sample`. A ticker outside those six that the live source cannot serve gets an error, not fake data.
- Scripted: replay speed (0.5x to 20x) and the buy and sell markers. The "paper result" is arithmetic on your markers (one unit each, marked to the last revealed close).
- The SMA is computed only from revealed bars, so it never looks ahead.

## Run

```
bun install
bun run dev      # http://localhost:3000
bun test
bun run build
```

No env vars or keys. Vercel: root directory `apps/lightweight-charts-replay`.

## Credit

Chart library: TradingView Lightweight Charts, Apache-2.0. The chart keeps TradingView's attribution link. Prices: Yahoo Finance public chart endpoint, not affiliated.

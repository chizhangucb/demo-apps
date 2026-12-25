// Builds data/prices.json: ~5 years of daily adjusted closes for the 10 presets from the
// Yahoo chart endpoint (no key). Run: bun scripts/build-prices.ts
import { writeFileSync } from "node:fs";

const TICKERS = ["SPY", "QQQ", "AAPL", "MSFT", "NVDA", "TSLA", "AMZN", "XOM", "GLD", "TLT"];

const out: Record<string, { dates: string[]; close: number[] }> = {};
for (const t of TICKERS) {
  const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${t}?range=5y&interval=1d`, {
    headers: { "user-agent": "Mozilla/5.0" },
  });
  if (!res.ok) throw new Error(`${t}: HTTP ${res.status}`);
  const r = (await res.json()).chart.result[0];
  const adj: (number | null)[] = r.indicators.adjclose[0].adjclose;
  const dates: string[] = [];
  const close: number[] = [];
  r.timestamp.forEach((ts: number, i: number) => {
    const v = adj[i];
    if (v == null || !Number.isFinite(v)) return;
    dates.push(new Date(ts * 1000).toISOString().slice(0, 10));
    close.push(Math.round(v * 10000) / 10000);
  });
  out[t] = { dates, close };
  console.log(t, dates.length, dates[0], dates[dates.length - 1]);
}
const asOf = Object.values(out).map((s) => s.dates[s.dates.length - 1]).sort().pop();
writeFileSync(new URL("../data/prices.json", import.meta.url), JSON.stringify({ asOf, source: "Yahoo Finance daily adjusted close, snapshot", tickers: out }));

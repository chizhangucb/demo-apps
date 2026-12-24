// Builds data/prices.json: ~3 years of daily adjusted closes for the 12 presets from the
// Yahoo chart endpoint (no key). Run: bun scripts/build-prices.ts
import { writeFileSync } from "node:fs";
import path from "node:path";

const TICKERS = ["AAPL", "MSFT", "NVDA", "AMZN", "JPM", "XOM", "JNJ", "KO", "GLD", "TLT", "VNQ", "EEM"];

async function fetchSeries(t: string): Promise<Map<string, number>> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${t}?range=3y&interval=1d`;
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error(`${t}: HTTP ${res.status}`);
  const r = (await res.json()).chart.result[0];
  const adj: (number | null)[] = r.indicators.adjclose[0].adjclose;
  const out = new Map<string, number>();
  r.timestamp.forEach((ts: number, i: number) => {
    const v = adj[i];
    if (v != null) out.set(new Date(ts * 1000).toISOString().slice(0, 10), v);
  });
  return out;
}

const series = new Map<string, Map<string, number>>();
for (const t of TICKERS) series.set(t, await fetchSeries(t));

// Keep only dates present for every ticker so the return matrix has no gaps.
let dates = [...series.get(TICKERS[0])!.keys()];
for (const t of TICKERS) dates = dates.filter((d) => series.get(t)!.has(d));
dates.sort();

const prices: Record<string, number[]> = {};
for (const t of TICKERS) prices[t] = dates.map((d) => Math.round(series.get(t)!.get(d)! * 1e4) / 1e4);

const out = { asOf: dates[dates.length - 1], from: dates[0], fetched: new Date().toISOString().slice(0, 10), source: "Yahoo Finance chart endpoint, adjusted close", dates, prices };
writeFileSync(path.join(import.meta.dir, "..", "data", "prices.json"), JSON.stringify(out));
console.log(`wrote ${dates.length} dates ${out.from}..${out.asOf} for ${TICKERS.length} tickers`);

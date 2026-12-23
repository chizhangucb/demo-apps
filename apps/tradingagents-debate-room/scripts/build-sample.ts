// Writes data/sample/<TICKER>.json from real daily bars (Yahoo chart endpoint, no key).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { maxDrawdownPct, returnPct, rsi, sma, volatilityPct } from "../src/lib/indicators";
import { NAMES, SAMPLE_TICKERS } from "../src/lib/symbols";
import type { Snapshot } from "../src/lib/types";

for (const t of SAMPLE_TICKERS) {
  const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${t}?range=2y&interval=1d`, {
    headers: { "user-agent": "Mozilla/5.0" },
  });
  if (!res.ok) throw new Error(`${t}: HTTP ${res.status}`);
  const j = await res.json();
  const r = j.chart.result[0];
  const ts: number[] = r.timestamp;
  const cl: (number | null)[] = r.indicators.quote[0].close;
  const bars = ts.map((x, i) => ({ d: new Date(x * 1000).toISOString().slice(0, 10), c: cl[i] })).filter((b): b is { d: string; c: number } => b.c !== null);
  const closes = bars.map((b) => b.c);
  const year = closes.slice(-252);
  const r1 = (n: number | null) => Math.round((n as number) * 100) / 100;
  const snap: Snapshot = {
    ticker: t,
    name: NAMES[t],
    asOf: bars[bars.length - 1].d,
    fetchedAt: new Date().toISOString().slice(0, 10),
    source: "Yahoo Finance chart endpoint, daily closes",
    close: r1(closes[closes.length - 1]),
    ret1m: r1(returnPct(closes, 21)),
    ret3m: r1(returnPct(closes, 63)),
    ret1y: r1(returnPct(closes, 252)),
    high52: r1(Math.max(...year)),
    low52: r1(Math.min(...year)),
    sma50: r1(sma(closes, 50)),
    sma200: r1(sma(closes, 200)),
    rsi14: r1(rsi(closes, 14)),
    vol30: r1(volatilityPct(closes, 30)),
    maxDrawdown1y: r1(maxDrawdownPct(year)),
  };
  writeFileSync(join(import.meta.dir, "..", "data", "sample", `${t}.json`), JSON.stringify(snap, null, 2) + "\n");
  console.log(t, snap.asOf, snap.close);
}

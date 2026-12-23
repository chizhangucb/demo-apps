// Writes data/sample/<TICKER>.json from real Yahoo daily bars.
import { parseYahoo } from "../src/lib/bars";

const TICKERS = ["AAPL", "MSFT", "NVDA", "TSLA", "SPY", "KO"];
for (const t of TICKERS) {
  const res = await fetch(
    `https://query1.finance.yahoo.com/v8/finance/chart/${t}?range=2y&interval=1d`,
    { headers: { "User-Agent": "Mozilla/5.0 (replay-demo sample builder)" } },
  );
  if (!res.ok) throw new Error(`${t}: HTTP ${res.status}`);
  const bars = parseYahoo(await res.json());
  const body = { ticker: t, source: "sample", fetchedAt: new Date().toISOString(), bars };
  await Bun.write(`data/sample/${t}.json`, JSON.stringify(body));
  console.log(t, bars.length, bars[bars.length - 1].time);
}

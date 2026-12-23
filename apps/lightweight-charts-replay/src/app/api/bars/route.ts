import { normalizeSymbol, parseYahoo } from "@/lib/bars";
import { SAMPLES } from "@/lib/samples";
import type { BarsResponse } from "@/lib/types";

const CACHE = "public, s-maxage=3600, stale-while-revalidate=86400";

function json(body: unknown, status = 200, cache = CACHE) {
  return Response.json(body, { status, headers: { "Cache-Control": cache } });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const ticker = normalizeSymbol(url.searchParams.get("ticker"));
  if (!ticker) return json({ error: "Enter a ticker like AAPL (letters, dot or dash)." }, 400, "no-store");

  const sample = SAMPLES[ticker];
  const fallback = (note: string) =>
    sample
      ? json({ ...sample, source: "sample", note } satisfies BarsResponse, 200, "no-store")
      : json({ error: `No data for ${ticker}: the live source failed and there is no bundled sample for it.` }, 502, "no-store");

  if (url.searchParams.get("force") === "sample") return fallback("Forced sample.");

  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=2y&interval=1d`,
      { headers: { "User-Agent": "Mozilla/5.0 (replay-demo)" }, signal: AbortSignal.timeout(8000) },
    );
    if (res.status === 404) return json({ error: `Unknown ticker ${ticker}.` }, 404, "no-store");
    if (!res.ok) return fallback(`Live source answered HTTP ${res.status}.`);
    const bars = parseYahoo(await res.json());
    if (bars.length < 30) return fallback("Live source returned too few bars.");
    const body: BarsResponse = { ticker, source: "live", fetchedAt: new Date().toISOString(), bars };
    return json(body);
  } catch {
    return fallback("Live source unreachable.");
  }
}

import { getScripted, getSnapshot } from "@/lib/samples";
import { normalizeSymbol, SAMPLE_TICKERS } from "@/lib/symbols";

/** Sample data and the scripted debate for one ticker. */
export async function GET(req: Request) {
  const ticker = normalizeSymbol(new URL(req.url).searchParams.get("ticker"));
  if (!ticker) return Response.json({ error: "Not a valid ticker.", samples: SAMPLE_TICKERS }, { status: 400 });
  const snapshot = getSnapshot(ticker);
  const scripted = getScripted(ticker);
  if (!snapshot || !scripted) return Response.json({ error: `No sample data for ${ticker}. The desk never invents numbers.`, samples: SAMPLE_TICKERS }, { status: 404 });
  return Response.json({ snapshot, scripted });
}

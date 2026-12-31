import { getSnapshot } from "@/lib/samples";
import { allowStart, clientIp, issueTicket } from "@/lib/ticket";
import { normalizeSymbol } from "@/lib/symbols";
import { liveEnabled } from "@/server/claude";

/** Start a live run: one per visitor per minute. Returns the signed ticket /api/turn checks. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { ticker?: unknown };
  const ticker = normalizeSymbol(body.ticker);
  if (!ticker || !getSnapshot(ticker)) return Response.json({ error: "No sample data for that ticker." }, { status: 404 });
  if (!liveEnabled()) return Response.json({ error: "Live mode is off: the server has no AI Gateway access." }, { status: 503 });
  const ip = clientIp(req);
  const gate = allowStart(ip);
  if (!gate.ok) return Response.json({ error: `One live run per minute. Try again in ${gate.retryInS} s.` }, { status: 429 });
  return Response.json({ ticket: issueTicket(ip, ticker) });
}

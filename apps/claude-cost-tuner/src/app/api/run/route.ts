import { clientIp, issueTicket } from "@/lib/rate-limit";
import { liveEnabled } from "@/server/claude";

/** Start a live run: one per visitor per minute. Returns the ticket the turn route checks. */
export async function POST(req: Request) {
  if (!liveEnabled()) return Response.json({ error: "Live mode is off: the server has no AI Gateway access." }, { status: 503 });
  const t = issueTicket(clientIp(req));
  if (!t.ok) return Response.json({ error: `One live run per minute. Try again in ${t.retryInS} s.` }, { status: 429 });
  return Response.json({ ticket: t.id, seed: t.ticket.seed, runDate: t.ticket.runDate });
}

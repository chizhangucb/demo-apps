import { ORDER, validTranscript } from "@/lib/desk";
import { getSnapshot } from "@/lib/samples";
import { clientIp, verifyTicket } from "@/lib/ticket";
import { liveEnabled, runTurn } from "@/server/claude";

export const maxDuration = 60;

/** One live desk turn. The transcript so far comes from the client; the ticket fixes ticker, visitor and expiry. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { ticket?: unknown; transcript?: unknown };
  const ticket = verifyTicket(body.ticket, clientIp(req));
  if (!ticket) return Response.json({ error: "Invalid or expired ticket." }, { status: 401 });
  if (!liveEnabled()) return Response.json({ error: "Live mode is off." }, { status: 503 });
  const snap = getSnapshot(ticket.ticker);
  if (!snap) return Response.json({ error: "No sample data." }, { status: 404 });
  if (!validTranscript(body.transcript)) return Response.json({ error: "Bad transcript." }, { status: 400 });
  try {
    const turn = await runTurn(snap, body.transcript);
    return Response.json({ turn, step: body.transcript.length, done: body.transcript.length + 1 >= ORDER.length });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Claude call failed." }, { status: 502 });
  }
}

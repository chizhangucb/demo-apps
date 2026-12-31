import { SCRIPT } from "@/data/scenario";
import { consumeTicket } from "@/lib/rate-limit";
import { liveEnabled, LiveError, runTurn } from "@/server/claude";

export const maxDuration = 300;
const MAX_BODY = 600_000;

export async function POST(req: Request) {
  if (!liveEnabled()) return Response.json({ error: "Live mode is off: the server has no AI Gateway access." }, { status: 503 });
  const raw = await req.text();
  if (raw.length > MAX_BODY) return Response.json({ error: "Request too large." }, { status: 413 });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Body must be JSON." }, { status: 400 });
  }
  const side = body.side;
  const turn = Number(body.turn);
  if ((side !== "leaky" && side !== "tuned") || !Number.isInteger(turn) || turn < 0 || turn >= SCRIPT.length) {
    return Response.json({ error: "Bad side or turn." }, { status: 400 });
  }
  const ticket = consumeTicket(String(body.ticket ?? ""), side, SCRIPT.length);
  if (!ticket) return Response.json({ error: "Run ticket missing, expired or used up. Start a new run." }, { status: 429 });
  try {
    const out = await runTurn({
      side,
      turn,
      messages: Array.isArray(body.messages) ? body.messages : [],
      previousMessageId: typeof body.previousMessageId === "string" ? body.previousMessageId : null,
      previousPrefix: (body.previousPrefix as never) ?? null,
      seed: ticket.seed,
      runDate: ticket.runDate,
    });
    return Response.json(out);
  } catch (err) {
    const e = err instanceof LiveError ? err : new LiveError(String(err), 500);
    return Response.json({ error: e.message }, { status: e.status });
  }
}

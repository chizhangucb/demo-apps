import { clientIp, allow } from "@/lib/rate-limit";
import { cleanDecideInput } from "@/lib/validate";
import { decide, liveEnabled, LiveError } from "@/server/claude";

export const maxDuration = 60;

/** One trading session for up to 8 traders: Claude returns each trader's order and forum post. */
export async function POST(req: Request) {
  if (!liveEnabled()) return Response.json({ error: "Live mode is off: no ANTHROPIC_API_KEY on the server." }, { status: 503 });
  // A live run is about 16 calls, so this allows roughly two runs per visitor per ten minutes.
  const gate = allow(`decide:${clientIp(req)}`, 36, 10 * 60_000);
  if (!gate.ok) return Response.json({ error: `Live runs are limited. Try again in ${Math.ceil(gate.retryInS / 60)} min.` }, { status: 429 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Bad JSON." }, { status: 400 });
  }
  const input = cleanDecideInput(body);
  if (!input) return Response.json({ error: "Bad market state." }, { status: 400 });
  try {
    return Response.json(await decide(input));
  } catch (e) {
    const err = e instanceof LiveError ? e : new LiveError("Live call failed.", 502);
    return Response.json({ error: err.message }, { status: err.status });
  }
}

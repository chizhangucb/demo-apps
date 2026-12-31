import { clientIp, allow } from "@/lib/rate-limit";
import { cleanRoundInput } from "@/lib/validate";
import { liveEnabled, LiveError, makeAsk, modelFor } from "@/server/claude";
import { improveSkill, scoreSkill } from "@/server/round";

export const maxDuration = 60;

/** One half of a live round: "score" tests the skill on 3 tasks, "improve" proposes, checks and re-tests an edit. */
export async function POST(req: Request) {
  if (!liveEnabled()) return Response.json({ error: "Live mode is off: no AI Gateway sign-in on the server." }, { status: 503 });
  // A live round is about 10 calls over two requests: roughly three rounds per visitor per ten minutes.
  const gateResult = allow(`round:${clientIp(req)}`, 6, 10 * 60_000);
  if (!gateResult.ok) return Response.json({ error: `Live rounds are limited. Try again in ${Math.ceil(gateResult.retryInS / 60)} min.` }, { status: 429 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Bad JSON." }, { status: 400 });
  }
  const input = cleanRoundInput(body);
  if (!input) return Response.json({ error: "Bad input: paste a skill of 10 to 6000 characters and at most 80 lines." }, { status: 400 });
  const counter = { calls: 0 };
  const started = Date.now();
  try {
    const ask = makeAsk(process.env, counter);
    const result = input.step === "score" ? await scoreSkill(ask, input) : await improveSkill(ask, input);
    return Response.json({ ...result, model: modelFor(), calls: counter.calls, ms: Date.now() - started });
  } catch (e) {
    const err = e instanceof LiveError ? e : new LiveError("Live call failed.", 502);
    return Response.json({ error: err.message }, { status: err.status });
  }
}

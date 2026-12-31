import { EFFORT_QUESTION } from "@/data/scenario";
import { EFFORTS, type Effort } from "@/lib/prompts";
import { allow, clientIp } from "@/lib/rate-limit";
import { liveEnabled, LiveError, runEffort } from "@/server/claude";

export const maxDuration = 300;

export async function POST(req: Request) {
  if (!liveEnabled()) return Response.json({ error: "Live mode is off: the server has no AI Gateway access." }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { effort?: string };
  const effort = body.effort as Effort;
  if (!EFFORTS.includes(effort)) return Response.json({ error: "Unknown effort level." }, { status: 400 });
  // One sweep per visitor per minute: each level may run once per window.
  const gate = allow(`effort:${clientIp(req)}:${effort}`, 60_000);
  if (!gate.ok) return Response.json({ error: `One sweep per minute. Try again in ${gate.retryInS} s.` }, { status: 429 });
  try {
    return Response.json(await runEffort(effort, EFFORT_QUESTION));
  } catch (err) {
    const e = err instanceof LiveError ? err : new LiveError(String(err), 500);
    return Response.json({ error: e.message }, { status: e.status });
  }
}

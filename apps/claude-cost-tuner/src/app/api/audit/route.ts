import { MAX_AUDIT_CHARS } from "@/lib/audit-scan";
import { allow, clientIp } from "@/lib/rate-limit";
import { liveEnabled, LiveError, runAudit } from "@/server/claude";

export const maxDuration = 120;

export async function POST(req: Request) {
  if (!liveEnabled()) return Response.json({ error: "Live mode is off: the server has no AI Gateway access." }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { prompt?: unknown };
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return Response.json({ error: "Paste a prompt first." }, { status: 400 });
  if (prompt.length > MAX_AUDIT_CHARS) return Response.json({ error: `Prompt is over ${MAX_AUDIT_CHARS} characters.` }, { status: 413 });
  const gate = allow(`audit:${clientIp(req)}`, 30_000);
  if (!gate.ok) return Response.json({ error: `One audit per 30 s. Try again in ${gate.retryInS} s.` }, { status: 429 });
  try {
    return Response.json(await runAudit(prompt));
  } catch (err) {
    const e = err instanceof LiveError ? err : new LiveError(String(err), 500);
    return Response.json({ error: e.message }, { status: e.status });
  }
}

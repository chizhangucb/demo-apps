import Anthropic from "@anthropic-ai/sdk";
import { buildSystemPrompt, DEFAULT_MODEL, MAX_OUTPUT_TOKENS, parseReview, REVIEW_SCHEMA, type Reviewer } from "@/lib/review";

/** One finite attempt: no SDK retries, and inside the route's maxDuration. */
export const TIMEOUT_MS = 50_000;

class LiveError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export const reviewWithClaude: Reviewer = async (code, env) => {
  const model = env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL;
  // Keys not scoped to one workspace need anthropic-workspace-id on every request.
  const workspaceId = env.ANTHROPIC_WORKSPACE_ID?.trim();
  const client = new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    timeout: TIMEOUT_MS,
    maxRetries: 0,
    ...(workspaceId ? { defaultHeaders: { "anthropic-workspace-id": workspaceId } } : {}),
  });
  const t0 = Date.now();
  let res;
  try {
    res = await client.messages.create({
      model,
      max_tokens: MAX_OUTPUT_TOKENS,
      output_config: { effort: "low", format: { type: "json_schema", schema: REVIEW_SCHEMA as unknown as Record<string, unknown> } },
      system: buildSystemPrompt(),
      messages: [{ role: "user", content: `Review this animation code:\n\n\`\`\`\n${code}\n\`\`\`` }],
    });
  } catch (err) {
    if (err instanceof Anthropic.APIConnectionTimeoutError) throw new LiveError(`Claude did not answer within ${TIMEOUT_MS / 1000} s.`, 504);
    if (err instanceof Anthropic.AuthenticationError) throw new LiveError("The server's Anthropic key was rejected.", 502);
    if (err instanceof Anthropic.RateLimitError) throw new LiveError("Claude is rate limited right now. Try again later.", 429);
    if (err instanceof Anthropic.APIError) {
      const hint = /workspace/i.test(err.message) ? " Set ANTHROPIC_WORKSPACE_ID or use a workspace-scoped key." : "";
      throw new LiveError(`Claude API error ${err.status ?? ""}: ${err.message}${hint}`.trim(), 502);
    }
    throw new LiveError(err instanceof Error ? err.message : String(err), 502);
  }
  if (res.stop_reason === "refusal") throw new LiveError("Claude declined to review this snippet.", 422);
  if (res.stop_reason === "max_tokens") throw new LiveError("The review ran past the output cap.", 502);
  const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new LiveError("Claude returned something that is not JSON.", 502);
  }
  const review = parseReview(raw);
  if (!review) throw new LiveError("Claude's review did not match the expected shape.", 502);
  return { review, model: res.model, ms: Date.now() - t0 };
};

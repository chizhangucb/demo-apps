import Anthropic from "@anthropic-ai/sdk";
import { getVercelOidcToken } from "@vercel/oidc";
import { buildSystemPrompt, DEFAULT_MODEL, MAX_OUTPUT_TOKENS, parseReview, REVIEW_SCHEMA, type Reviewer } from "@/lib/review";

/** Claude is reached through Vercel AI Gateway, signed in with the deployment's OIDC token. No API key. */
const GATEWAY_URL = "https://ai-gateway.vercel.sh";
const gatewayModel = (model: string) => (model.includes("/") ? model : `anthropic/${model}`);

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
  const t0 = Date.now();
  let res;
  try {
    const client = new Anthropic({ baseURL: GATEWAY_URL, apiKey: await getVercelOidcToken(), authToken: null, timeout: TIMEOUT_MS, maxRetries: 0 });
    res = await client.messages.create({
      model: gatewayModel(model),
      max_tokens: MAX_OUTPUT_TOKENS,
      output_config: { effort: "low", format: { type: "json_schema", schema: REVIEW_SCHEMA as unknown as Record<string, unknown> } },
      system: buildSystemPrompt(),
      messages: [{ role: "user", content: `Review this animation code:\n\n\`\`\`\n${code}\n\`\`\`` }],
    });
  } catch (err) {
    if (err instanceof Anthropic.APIConnectionTimeoutError) throw new LiveError(`Claude did not answer within ${TIMEOUT_MS / 1000} s.`, 504);
    if (err instanceof Anthropic.AuthenticationError) throw new LiveError("AI Gateway refused the server's token.", 502);
    if (err instanceof Anthropic.RateLimitError) throw new LiveError("Claude is rate limited right now. Try again later.", 429);
    if (err instanceof Anthropic.APIError) {
      throw new LiveError(`Claude API error ${err.status ?? ""}: ${err.message}`.trim(), 502);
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
  return { review, model: res.model.replace(/^anthropic\//, ""), ms: Date.now() - t0 };
};

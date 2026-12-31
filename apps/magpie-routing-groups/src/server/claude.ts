import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getVercelOidcToken } from "@vercel/oidc";

// Same env names as apps/claude-agent-loops. Read server-side only.
/** Claude is reached through Vercel AI Gateway, signed in with the deployment's OIDC token. No API key. */
const GATEWAY_URL = "https://ai-gateway.vercel.sh";
const gatewayModel = (model: string) => (model.includes("/") ? model : `anthropic/${model}`);

export const MODEL = process.env.ANTHROPIC_MODEL?.trim() || "claude-opus-5-5";
const EFFORT = (process.env.ANTHROPIC_EFFORT?.trim() || "low") as "low" | "medium" | "high";

/** Hard caps: a run makes at most 3 live calls, each with a small output budget. */
export const MAX_CALLS_PER_RUN = 3;
const MAX_TOKENS = 600;

export function liveAvailable(): boolean {
  // On Vercel the token comes with each request; locally `vercel env pull` puts it in the env.
  return Boolean(process.env.VERCEL || process.env.VERCEL_OIDC_TOKEN?.trim());
}

async function client() {
  return new Anthropic({ baseURL: GATEWAY_URL, apiKey: await getVercelOidcToken(), authToken: null });
}

export async function liveReply(agent: string, prompt: string, servedAs: string): Promise<{ text: string; tokens: number }> {
  const res = await (await client()).beta.messages.create({
    model: gatewayModel(MODEL),
    max_tokens: MAX_TOKENS,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: EFFORT },
    system:
      "You play a model answering one turn of a coding agent in a simulated routing demo. There is no real repository. " +
      "Answer in at most two short sentences of plain text, no markdown. Do not use em dashes or en dashes.",
    messages: [{ role: "user", content: `Agent: ${agent}. Routed to: ${servedAs}. Turn: ${prompt.slice(0, 200)}` }],
  });
  if (res.stop_reason === "refusal") throw new Error("declined");
  const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
  if (!text) throw new Error("empty reply");
  return { text: text.replace(/[\u2013\u2014]/g, ","), tokens: res.usage.input_tokens + res.usage.output_tokens };
}

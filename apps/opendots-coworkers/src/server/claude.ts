import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getVercelOidcToken } from "@vercel/oidc";
import type { LiveWriter } from "./agent";

/** Claude is reached through Vercel AI Gateway, signed in with the deployment's OIDC token. No API key. */
const GATEWAY_URL = "https://ai-gateway.vercel.sh";
const gatewayModel = (model: string) => (model.includes("/") ? model : `anthropic/${model}`);

export const MODEL = process.env.ANTHROPIC_MODEL?.trim() || "claude-opus-5-5";
type Effort = "low" | "medium" | "high" | "xhigh" | "max";
const EFFORT = (process.env.ANTHROPIC_EFFORT?.trim() || "low") as Effort;

export function liveAvailable(): boolean {
  // On Vercel the token comes with each request; locally `vercel env pull` puts it in the env.
  return Boolean(process.env.VERCEL || process.env.VERCEL_OIDC_TOKEN?.trim());
}

async function client() {
  return new Anthropic({ baseURL: GATEWAY_URL, apiKey: await getVercelOidcToken(), authToken: null });
}

const SYSTEM = `You are the Writer Dot, an AI coworker. Turn the Researcher's findings into a short one-page
document in Markdown: "## " section headings and "- " bullets only, under 180 words, no title line
(the title is set separately). Use only the findings you are given; do not invent sources.`;

/** Live path: Claude writes the page body. Tool calls stay simulated and gated by the same server check. */
export const liveWriter: LiveWriter = async function* (task, findings) {
  const stream = (await client()).messages.stream({
    model: gatewayModel(MODEL),
    max_tokens: 1500,
    output_config: { effort: EFFORT },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `Task: ${task.prompt}\n\nFindings:\n${findings
          .map((f) => `- ${f.title}: ${f.detail}${f.source ? ` (${f.source})` : " (no source)"}`)
          .join("\n")}`,
      },
    ],
  });
  for await (const ev of stream) {
    if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") yield ev.delta.text;
  }
};

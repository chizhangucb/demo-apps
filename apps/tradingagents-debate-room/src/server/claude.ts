import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getVercelOidcToken } from "@vercel/oidc";
import { MEMO_SCHEMA, ORDER, parseMemo, systemFor, userFor } from "@/lib/desk";
import type { Snapshot, Turn } from "@/lib/types";

/** Claude is reached through Vercel AI Gateway, signed in with the deployment's OIDC token. No API key. */
const GATEWAY_URL = "https://ai-gateway.vercel.sh";
const gatewayModel = (model: string) => (model.includes("/") ? model : `anthropic/${model}`);

export const DEFAULT_MODEL = "claude-sonnet-5-5";
const TIMEOUT_MS = 45_000;

export function liveEnabled(): boolean {
  // On Vercel the token comes with each request; locally `vercel env pull` puts it in the env.
  return Boolean(process.env.VERCEL || process.env.VERCEL_OIDC_TOKEN?.trim());
}

export function modelName(): string {
  return process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL;
}

async function client() {
  return new Anthropic({ baseURL: GATEWAY_URL, apiKey: await getVercelOidcToken(), authToken: null, timeout: TIMEOUT_MS, maxRetries: 1 });
}

/** One desk turn. `turns` is the transcript so far; its length picks the seat. */
export async function runTurn(snap: Snapshot, turns: Turn[]): Promise<Turn> {
  const role = ORDER[turns.length];
  const isPm = role === "pm";
  const res = await (await client()).beta.messages.create({
    model: gatewayModel(modelName()),
    max_tokens: isPm ? 900 : 400,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: {
      effort: "low",
      ...(isPm ? { format: { type: "json_schema" as const, schema: MEMO_SCHEMA as unknown as Record<string, unknown> } } : {}),
    },
    system: isPm
      ? `${systemFor(role)}\nReturn JSON: rating (BUY, HOLD or SELL), thesis (one sentence), reasons (exactly 3 short strings, each citing a number from DATA), changeMyMind (one sentence), size (a few plain words).`
      : systemFor(role),
    messages: [{ role: "user", content: userFor(snap, turns) }],
  });
  if (res.stop_reason === "refusal") throw new Error("Claude declined this turn.");
  if (res.stop_reason === "max_tokens") throw new Error("Claude ran out of tokens.");
  const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
  if (!text) throw new Error("Claude returned no text.");
  if (!isPm) return { role, text };
  const memo = parseMemo(JSON.parse(text));
  if (!memo) throw new Error("The memo did not parse.");
  return { role, text: `Decision: ${memo.rating} ${snap.ticker}. ${memo.thesis}`, memo };
}

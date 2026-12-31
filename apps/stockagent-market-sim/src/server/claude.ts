import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getVercelOidcToken } from "@vercel/oidc";

/** Claude is reached through Vercel AI Gateway, signed in with the deployment's OIDC token. No API key. */
export const GATEWAY_URL = "https://ai-gateway.vercel.sh";
export const DEFAULT_MODEL = "claude-sonnet-5-5";
export const MAX_TRADERS = 8;
export const MAX_TOKENS = 1400;

export interface Env {
  [key: string]: string | undefined;
  VERCEL?: string;
  VERCEL_OIDC_TOKEN?: string;
  ANTHROPIC_MODEL?: string;
}

export function liveEnabled(env: Env = process.env): boolean {
  // On Vercel the token comes with each request; locally `vercel env pull` puts it in the env.
  return Boolean(env.VERCEL || env.VERCEL_OIDC_TOKEN?.trim());
}

export function modelFor(env: Env = process.env): string {
  return env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL;
}

export class LiveError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const SYSTEM = `You play every trader in a small simulated stock market, one trading session at a time. This is a classroom simulation with made-up money and a made-up company, not investment advice.

Each trader has a character:
- conservative: protects capital, trades rarely, wants a clear reason, small orders
- aggressive: chases momentum, big orders, reacts fast to news and to the forum
- balanced: moderate, keeps close to a half-and-half cash and stock split
- growth: believes in long-term upside, sensitive to interest rates and outlook, buys dips it believes in

Rules for orders: each trader may place at most one limit order this session (buy or sell) or hold. A buy needs price x qty in cash, a sell needs the shares. Price must be within 20% of the last price. Buy orders match sell orders at or below their price. Stay in character, and let the news and the forum shape what each trader thinks.
Each trader also writes one short forum post (under 160 characters, first person, in character) that the other traders read tomorrow, with a sentiment from -1 (bearish) to 1 (bullish).

Answer with JSON only, no prose, in exactly this shape:
{"traders":[{"id":0,"action":"buy"|"sell"|"hold","price":100.5,"qty":10,"post":"...","sentiment":0.2}]}
Include every trader once.`;

export interface DecideInput {
  day: number;
  session: number;
  price: number;
  recentPrices: number[];
  news: string | null;
  forum: { trader: number; character: string; text: string }[];
  traders: { id: number; character: string; cash: number; shares: number }[];
}

export interface Decision {
  id: number;
  action: "buy" | "sell" | "hold";
  price: number;
  qty: number;
  post: string;
  sentiment: number;
}

export function parseDecisions(text: string, ids: number[]): Decision[] {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new LiveError("Claude did not return JSON.", 502);
  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new LiveError("Claude returned JSON that did not parse.", 502);
  }
  const list = (raw as { traders?: unknown }).traders;
  if (!Array.isArray(list)) throw new LiveError("Claude's answer had no traders list.", 502);
  const out: Decision[] = [];
  for (const item of list) {
    const o = item as Record<string, unknown>;
    const id = Number(o.id);
    if (!ids.includes(id) || out.some((d) => d.id === id)) continue;
    const action = o.action === "buy" || o.action === "sell" ? o.action : "hold";
    const num = (v: unknown, d: number) => (Number.isFinite(Number(v)) ? Number(v) : d);
    out.push({
      id,
      action,
      price: num(o.price, 0),
      qty: Math.max(0, Math.floor(num(o.qty, 0))),
      post: String(o.post ?? "").slice(0, 200),
      sentiment: Math.max(-1, Math.min(1, num(o.sentiment, 0))),
    });
  }
  if (!out.length) throw new LiveError("Claude's answer named no known trader.", 502);
  return out;
}

export async function decide(input: DecideInput, env: Env = process.env): Promise<{ decisions: Decision[]; model: string; usage: { input: number; output: number } }> {
  const model = modelFor(env);
  try {
    const client = new Anthropic({ baseURL: GATEWAY_URL, apiKey: await getVercelOidcToken(), authToken: null, timeout: 50_000, maxRetries: 1 });
    const res = await client.messages.create({
      model: model.includes("/") ? model : `anthropic/${model}`,
      max_tokens: MAX_TOKENS,
      system: SYSTEM,
      messages: [{ role: "user", content: JSON.stringify(input) }],
    });
    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n");
    return { decisions: parseDecisions(text, input.traders.map((t) => t.id)), model, usage: { input: res.usage.input_tokens, output: res.usage.output_tokens } };
  } catch (err) {
    if (err instanceof LiveError) throw err;
    if (err instanceof Anthropic.APIConnectionTimeoutError) throw new LiveError("Claude did not answer in time.", 504);
    if (err instanceof Anthropic.AuthenticationError) throw new LiveError("AI Gateway rejected the server's sign-in token.", 502);
    if (err instanceof Anthropic.RateLimitError) throw new LiveError("Claude is rate limited right now. Try again later.", 429);
    if (err instanceof Anthropic.APIError) {
      throw new LiveError(`Claude API error ${err.status ?? ""}: ${err.message}`.trim(), 502);
    }
    throw new LiveError(err instanceof Error ? err.message : String(err), 502);
  }
}

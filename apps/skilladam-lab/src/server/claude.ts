import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getVercelOidcToken } from "@vercel/oidc";
import type { EditOp, Lines, Task } from "@/lib/types";

/** Claude is reached through Vercel AI Gateway, signed in with the deployment's OIDC token. No API key. */
export const GATEWAY_URL = "https://ai-gateway.vercel.sh";
export const DEFAULT_MODEL = "claude-sonnet-5-5";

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

/** One text-in, text-out call. Counted so the page can show how many calls a round made. */
export type Ask = (system: string, user: string, maxTokens: number) => Promise<string>;

export function makeAsk(env: Env = process.env, counter: { calls: number } = { calls: 0 }): Ask {
  const model = modelFor(env);
  const gatewayModel = model.includes("/") ? model : `anthropic/${model}`;
  return async (system, user, maxTokens) => {
    counter.calls++;
    try {
      const client = new Anthropic({ baseURL: GATEWAY_URL, apiKey: await getVercelOidcToken(), authToken: null, timeout: 40_000, maxRetries: 1 });
      const res = await client.messages.create({ model: gatewayModel, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] });
      return res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n");
    } catch (err) {
      if (err instanceof Anthropic.APIConnectionTimeoutError) throw new LiveError("Claude did not answer in time.", 504);
      if (err instanceof Anthropic.AuthenticationError) throw new LiveError("AI Gateway rejected the server's sign-in token.", 502);
      if (err instanceof Anthropic.RateLimitError) throw new LiveError("Claude is rate limited right now. Try again later.", 429);
      if (err instanceof Anthropic.APIError) {
        throw new LiveError(`Claude API error ${err.status ?? ""}: ${err.message}`.trim(), 502);
      }
      throw new LiveError(err instanceof Error ? err.message : String(err), 502);
    }
  };
}

export function parseJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new LiveError("Claude did not return JSON.", 502);
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new LiveError("Claude returned JSON that did not parse.", 502);
  }
}

const clamp01 = (v: unknown) => Math.max(0, Math.min(1, Number.isFinite(Number(v)) ? Number(v) : 0));

/** Work each task with the skill in force. Parallel, one call per task. */
export async function rollouts(ask: Ask, skill: Lines, tasks: Task[]): Promise<string[]> {
  const system = `You are a coding assistant. Follow this skill exactly when you answer. The skill is the only guidance you have.\n\n<skill>\n${skill.join("\n")}\n</skill>`;
  return Promise.all(tasks.map((t) => ask(system, `Review this change:\n\n${t.code}`, 500)));
}

/** A judge scores each review 0 to 1 against the seeded bug and gives a short note on what was missed. */
export async function judge(ask: Ask, tasks: Task[], outputs: string[]): Promise<{ scores: number[]; notes: string[] }> {
  const system = `You grade code reviews. For each item you are told the one seeded bug. Score 0 to 1: 0 if the review misses it, 0.5 if it hints at it without saying what is wrong, 1 if it names the bug, why it matters and a fix. Subtract up to 0.2 for padding or invented problems. Write one short note per item on what the review missed or got right.
Answer with JSON only: {"items":[{"score":0.5,"note":"..."}]} with exactly one item per review, in order.`;
  const user = tasks.map((t, i) => `### Item ${i + 1}\nSeeded bug: ${t.bug}\nCode:\n${t.code}\nReview:\n${outputs[i].slice(0, 1800)}`).join("\n\n");
  const raw = parseJson(await ask(system, user, 600)) as { items?: { score?: unknown; note?: unknown }[] };
  const items = Array.isArray(raw.items) ? raw.items : [];
  return {
    scores: tasks.map((_, i) => Math.round(clamp01(items[i]?.score) * 100) / 100),
    notes: tasks.map((_, i) => String(items[i]?.note ?? "").slice(0, 240)),
  };
}

export interface Proposal {
  ops: EditOp[];
  problem: string;
  fix: string;
}

/** Ask for line edits that fit the budget, knowing the notes and what was already reverted. */
export async function propose(
  ask: Ask,
  args: { skill: Lines; goal: string; budget: number; notes: string[]; scores: number[]; avoid: string[]; complaint?: string },
): Promise<Proposal> {
  const numbered = args.skill.map((l, i) => `${i}: ${l}`).join("\n");
  const system = `You improve an agent skill file by editing a few lines. The edit budget is ${args.budget} changed lines in total: every removed line and every added line counts one. Stay inside it. Prefer small, specific edits over rewriting.
An edit is {"at": <0-based line index>, "remove": <how many lines to delete there>, "insert": [<new lines>]}. All indexes refer to the numbered file you are shown. Insert at an index to add before that line; use the file length to append.
Answer with JSON only: {"problem":"<the recurring mistake, one sentence>","fix":"<what you change, one sentence>","ops":[...]}`;
  const user = `Goal: ${args.goal}

Current skill (numbered):
${numbered}

Scores per test task (0 to 1): ${args.scores.join(", ")}
What the judge saw: ${args.notes.map((n, i) => `${i + 1}) ${n}`).join(" ")}
${args.avoid.length ? `Fixes already tried and reverted, do not repeat: ${args.avoid.join(" | ")}` : "No earlier attempts."}
${args.complaint ? `Your last proposal was refused: ${args.complaint}` : ""}`;
  const raw = parseJson(await ask(system, user, 900)) as { problem?: unknown; fix?: unknown; ops?: unknown };
  const ops: EditOp[] = [];
  for (const o of Array.isArray(raw.ops) ? raw.ops.slice(0, 8) : []) {
    const r = o as Record<string, unknown>;
    const at = Math.floor(Number(r.at));
    const remove = Math.floor(Number(r.remove ?? 0));
    const insert = Array.isArray(r.insert) ? r.insert.slice(0, 10).map((x) => String(x).slice(0, 240).replace(/\r?\n/g, " ")) : [];
    if (!Number.isFinite(at) || at < 0 || at > args.skill.length || !Number.isFinite(remove) || remove < 0 || remove > args.skill.length) continue;
    ops.push({ at, remove, insert });
  }
  if (!ops.length) throw new LiveError("Claude proposed no usable edit.", 502);
  return { ops, problem: String(raw.problem ?? "").slice(0, 240), fix: String(raw.fix ?? "").slice(0, 240) };
}

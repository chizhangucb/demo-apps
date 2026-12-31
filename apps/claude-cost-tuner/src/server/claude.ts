import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getVercelOidcToken } from "@vercel/oidc";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runTool, SCRIPT } from "@/data/scenario";
import { addMeters, costUsd, metersFromUsage, ZERO, type Meters } from "@/lib/cost";
import { explainApiDiagnostics, localDiff, snapshot, type PrefixSnapshot } from "@/lib/diagnose";
import { buildTunedSystem, buildTurn, maxTokensFor, type Effort, type Side } from "@/lib/prompts";
import type { EffortRow, TurnRow } from "@/lib/types";

/** Claude is reached through Vercel AI Gateway, signed in with the deployment's OIDC token. No API key. */
const GATEWAY_URL = "https://ai-gateway.vercel.sh";
const gatewayModel = (model: string) => (model.includes("/") ? model : `anthropic/${model}`);

export const DEFAULT_MODEL = "claude-sonnet-5-5";
const DIAG_BETA = "cache-diagnosis-2026-04-07";
/** Hard cap on API calls inside one turn's tool loop. */
export const MAX_CALLS_PER_TURN = 6;
export const AUDIT_MAX_TOKENS = 6000;

type Msg = Anthropic.Beta.BetaMessageParam;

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

async function client(): Promise<Anthropic> {
  return new Anthropic({ baseURL: GATEWAY_URL, apiKey: await getVercelOidcToken(), authToken: null, timeout: 240_000, maxRetries: 1 });
}

export class LiveError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

function toLiveError(err: unknown): LiveError {
  if (err instanceof LiveError) return err;
  if (err instanceof Anthropic.APIConnectionTimeoutError) return new LiveError("Claude did not answer in time.", 504);
  if (err instanceof Anthropic.AuthenticationError) return new LiveError("AI Gateway refused the server's token.", 502);
  if (err instanceof Anthropic.RateLimitError) return new LiveError("Claude is rate limited right now. Try again later.", 429);
  if (err instanceof Anthropic.APIError) {
    return new LiveError(`Claude API error ${err.status ?? ""}: ${err.message}`.trim(), 502);
  }
  return new LiveError(err instanceof Error ? err.message : String(err), 502);
}

function textOf(content: Anthropic.Beta.BetaContentBlock[]): string {
  return content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
}

/** Copy of the history with thinking and redacted_thinking blocks removed from assistant turns. */
export function withoutThinking(messages: Msg[]): Msg[] {
  return messages.map((m) => {
    if (m.role !== "assistant" || typeof m.content === "string") return m;
    const content = m.content.filter((b) => b.type !== "thinking" && b.type !== "redacted_thinking");
    return { ...m, content: content.length ? content : [{ type: "text" as const, text: "(no text)" }] };
  });
}

export interface TurnInput {
  side: Side;
  turn: number;
  /** Conversation so far, exactly as returned by the previous turn. */
  messages: Msg[];
  /** id of the previous response on this side, for cache diagnostics. */
  previousMessageId: string | null;
  /** Prefix of the previous request on this side, for the local diff fallback. */
  previousPrefix: PrefixSnapshot | null;
  seed: number;
  runDate: string;
}

export interface TurnOutput {
  row: TurnRow;
  messages: Msg[];
  lastMessageId: string;
  lastPrefix: PrefixSnapshot;
}

/** One customer turn: build the request per side, run the mock tool loop, sum usage, explain the cache. */
export async function runTurn(input: TurnInput, env: Env = process.env): Promise<TurnOutput> {
  const userText = SCRIPT[input.turn];
  if (userText === undefined) throw new LiveError("No such turn.", 400);
  const model = modelFor(env);
  const c = await client();
  const messages: Msg[] = [...input.messages];
  let prevId = input.previousMessageId;
  let prevPrefix = input.previousPrefix;
  let meters: Meters = ZERO;
  const toolCalls: string[] = [];
  let firstDiagnosis: TurnRow["diagnosis"] | null = null;
  let useDiagnostics = true;
  let lastId = "";
  let lastPrefix: PrefixSnapshot | null = null;
  let reply = "";
  let effort: Effort = "low";
  const t0 = Date.now();
  let calls = 0;

  for (; calls < MAX_CALLS_PER_TURN; calls++) {
    // The leaky side rebuilds its system prompt and tool order on every request, as a careless harness would.
    const built = buildTurn(input.side, userText, {
      turnIndex: input.turn,
      now: new Date().toISOString(),
      requestId: crypto.randomUUID().slice(0, 8),
      seed: input.seed + calls * 104729,
      runDate: input.runDate,
    });
    effort = built.effort;
    if (calls === 0) messages.push({ role: "user", content: built.userContent });
    const snap = snapshot(built.system, built.tools, built.effort, messages);
    const local = localDiff(prevPrefix, snap);

    const params: Anthropic.Beta.MessageCreateParamsNonStreaming = {
      model: gatewayModel(model),
      max_tokens: built.maxTokens,
      system: built.system,
      tools: built.tools,
      // Thinking blocks are bound to the prefix they were made with. The leaky side changes its system
      // prompt every request, so the API rejects replayed blocks; drop them, as the API error advises.
      messages: input.side === "leaky" ? withoutThinking(messages) : messages,
      output_config: { effort: built.effort },
      ...(built.autoCache ? { cache_control: { type: "ephemeral" as const } } : {}),
    };
    let res: Anthropic.Beta.BetaMessage;
    try {
      res = useDiagnostics
        ? await c.beta.messages.create({ ...params, betas: [DIAG_BETA], diagnostics: { previous_message_id: prevId } })
        : await c.beta.messages.create(params);
    } catch (err) {
      if (useDiagnostics && err instanceof Anthropic.BadRequestError && /diagnos/i.test(err.message)) {
        // The field was rejected: fall back to the local prefix diff and say so in the UI.
        useDiagnostics = false;
        calls--;
        if (calls === -1) messages.pop();
        continue;
      }
      throw toLiveError(err);
    }

    meters = addMeters(meters, metersFromUsage(res.usage));
    if (calls === 0) {
      firstDiagnosis = useDiagnostics
        ? explainApiDiagnostics(res.diagnostics as never, prevId === null, local)
        : { ...local, text: `${local.text} (API diagnostics unavailable; local prefix diff.)` };
      // The API can report no divergence for a request that read nothing from cache (seen on the
      // leaky side, which sends no cache_control). Do not call that a hit; show the local diff.
      if (useDiagnostics && firstDiagnosis.kind === "hit" && metersFromUsage(res.usage).cacheRead === 0 && local.kind !== "hit") {
        firstDiagnosis = { ...local, text: `${local.text} (Local prefix diff: the API reported no divergence, but this request read 0 cached tokens.)` };
      }
    }
    prevId = res.id;
    prevPrefix = snap;
    lastId = res.id;
    lastPrefix = snap;
    // Append the full content, thinking blocks included, so the next request replays it unchanged.
    messages.push({ role: "assistant", content: res.content as Anthropic.Beta.BetaContentBlockParam[] });

    if (res.stop_reason === "refusal") {
      reply = "(Claude declined this turn.)";
      break;
    }
    if (res.stop_reason !== "tool_use") {
      reply = textOf(res.content) || (res.stop_reason === "max_tokens" ? "(Reply hit the output cap.)" : "");
      break;
    }
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const b of res.content) {
      if (b.type !== "tool_use") continue;
      toolCalls.push(b.name);
      const out = runTool(b.name, (b.input ?? {}) as Record<string, unknown>);
      results.push({ type: "tool_result", tool_use_id: b.id, content: out.content, ...(out.isError ? { is_error: true } : {}) });
    }
    messages.push({ role: "user", content: results });
    if (calls === MAX_CALLS_PER_TURN - 1) reply = "(Stopped: tool loop hit the per-turn cap.)";
  }

  return {
    row: {
      turn: input.turn,
      side: input.side,
      user: userText,
      reply,
      meters,
      costUsd: costUsd(meters),
      latencyMs: Date.now() - t0,
      apiCalls: Math.min(calls + 1, MAX_CALLS_PER_TURN),
      toolCalls,
      effort,
      diagnosis: firstDiagnosis ?? { source: "local", kind: "unknown", text: "No diagnosis." },
    },
    messages,
    lastMessageId: lastId,
    lastPrefix: lastPrefix!,
  };
}

/** One effort level of the sweep: the tuned system prompt, no tools, one question. */
export async function runEffort(effort: Effort, question: string, env: Env = process.env): Promise<EffortRow> {
  const c = await client();
  const t0 = Date.now();
  try {
    const res = await c.messages.create({
      model: gatewayModel(modelFor(env)),
      max_tokens: maxTokensFor(effort),
      system: buildTunedSystem(),
      cache_control: { type: "ephemeral" },
      output_config: { effort },
      messages: [{ role: "user", content: question }],
    });
    const m = metersFromUsage(res.usage);
    const answer =
      res.stop_reason === "refusal"
        ? "(Claude declined.)"
        : res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim() || "(No text returned.)";
    return { effort, output: m.output, costUsd: costUsd(m), latencyMs: Date.now() - t0, answer };
  } catch (err) {
    throw toLiveError(err);
  }
}

let auditSkill: string | null = null;
function auditSystem(): string {
  auditSkill ??= readFileSync(join(process.cwd(), "PLAN-data/claude-api/prompt-audit.md"), "utf8");
  return auditSkill;
}

export interface AuditFinding {
  quote: string;
  pattern: string;
  why: string;
  confidence: "high" | "medium" | "low";
}
export interface AuditResult {
  findings: AuditFinding[];
  cleaned_prompt: string;
}

const AUDIT_SCHEMA = {
  type: "object",
  properties: {
    findings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          quote: { type: "string" },
          pattern: { type: "string" },
          why: { type: "string" },
          confidence: { type: "string", enum: ["high", "medium", "low"] },
        },
        required: ["quote", "pattern", "why", "confidence"],
        additionalProperties: false,
      },
    },
    cleaned_prompt: { type: "string" },
  },
  required: ["findings", "cleaned_prompt"],
  additionalProperties: false,
};

/** "Audit with Claude": the vendored prompt-audit.md is the system prompt. */
export async function runAudit(prompt: string, env: Env = process.env): Promise<AuditResult & { ms: number; costUsd: number }> {
  const c = await client();
  const t0 = Date.now();
  try {
    const res = await c.messages.create({
      model: gatewayModel(modelFor(env)),
      max_tokens: AUDIT_MAX_TOKENS,
      system: auditSystem(),
      cache_control: { type: "ephemeral" },
      output_config: { effort: "low", format: { type: "json_schema", schema: AUDIT_SCHEMA } },
      messages: [
        {
          role: "user",
          content: `Audit this system prompt for a customer support bot on ${modelFor(env)}. Return each finding with the exact quoted text, the anti-pattern group, why it is dated, and your confidence, then the full proposed cleaned prompt. Keep real business rules.\n\n<prompt>\n${prompt}\n</prompt>`,
        },
      ],
    });
    if (res.stop_reason === "refusal") throw new LiveError("Claude declined to audit this prompt.", 422);
    if (res.stop_reason === "max_tokens") throw new LiveError("The audit ran past the output cap.", 502);
    const parsed = JSON.parse(res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("")) as AuditResult;
    return { ...parsed, ms: Date.now() - t0, costUsd: costUsd(metersFromUsage(res.usage)) };
  } catch (err) {
    if (err instanceof SyntaxError) throw new LiveError("Claude returned something that is not JSON.", 502);
    throw toLiveError(err);
  }
}

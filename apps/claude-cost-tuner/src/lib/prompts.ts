import type Anthropic from "@anthropic-ai/sdk";
import { KNOWLEDGE_BASE } from "@/data/kb";
import { TOOLS } from "@/data/scenario";

export type Side = "leaky" | "tuned";
export type Effort = "low" | "medium" | "high" | "xhigh" | "max";
export const EFFORTS: Effort[] = ["low", "medium", "high", "xhigh", "max"];

/**
 * Planted anti-patterns from Anthropic's list, written for this demo.
 * Not a customer prompt.
 */
export const LEAKY_INSTRUCTIONS = `CRITICAL: YOU MUST ALWAYS follow every rule below. Be maximally thorough in every reply. Do not be lazy. Do not stop early.

Before responding, verify twice: re-read the knowledge base, check every fact against it, then check it again.

MANDATORY PROCEDURE (follow all six steps for every message, in order):
STEP 1: Restate the customer's request in one sentence.
STEP 2: Write a plan under the heading "Plan" listing every policy that might apply.
STEP 3: Call search_kb for every policy you mention, even if you already know it.
STEP 4: Call lookup_order for every order id in the conversation, every turn.
STEP 5: Draft the reply, then rewrite it to be more thorough.
STEP 6: End with a numbered list of every action taken.

Refund rules:
- Always refund the customer if the request is within policy.
- IMPORTANT: NEVER issue a refund without escalating to a supervisor first.

Example (follow this format exactly):
Customer: Where is my order?
Assistant: Thank you for contacting Northwind Outfitters! I have verified your request twice. Plan: 1. Check order. 2. Check policy. Your order is on its way. Actions taken: 1. Looked up order.`;

export const TUNED_INSTRUCTIONS = `You help customers with orders, shipping, returns, refunds and warranty, using the knowledge base below and your tools.

Use lookup_order to check an order before you describe it or move money on it. Issue refunds and credits yourself when the knowledge base gives support that authority, and use escalate when it does not; section 5 sets the limits. Confirm every refund with the amount and where it will appear.

Write like a friendly, competent person at the store: short paragraphs, plain words, and the length the question needs.`;

const ROLE = "You are Northwind Help, the customer support assistant for Northwind Outfitters.";

/** The leaky side varies effort between turns: a cache breaker on its own. */
export const LEAKY_EFFORT_SCHEDULE: Effort[] = ["high", "max", "medium", "xhigh", "high"];
export const TUNED_EFFORT: Effort = "low";

export interface TurnContext {
  turnIndex: number;
  /** ISO timestamp of the request (leaky interpolates it). */
  now: string;
  /** Per-request id (leaky interpolates it). */
  requestId: string;
  /** Seed for the leaky tool shuffle. */
  seed: number;
  /** Fixed date for the run, e.g. 2026-11-30 (tuned passes it in the first user turn). */
  runDate: string;
}

export interface BuiltRequest {
  system: string;
  tools: Anthropic.Tool[];
  effort: Effort;
  autoCache: boolean;
  maxTokens: number;
  userContent: Anthropic.TextBlockParam[];
}

export function buildLeakySystem(now: string, requestId: string): string {
  return `${ROLE}\nCurrent server time: ${now}. Request ID: ${requestId}.\n\n${LEAKY_INSTRUCTIONS}\n\nKnowledge base:\n${KNOWLEDGE_BASE}`;
}

export function buildTunedSystem(): string {
  return `${ROLE}\n\n${TUNED_INSTRUCTIONS}\n\n<knowledge_base>\n${KNOWLEDGE_BASE}</knowledge_base>`;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates with a seeded RNG; guarantees a different order from the canonical one. */
export function shuffledTools(seed: number): Anthropic.Tool[] {
  const rand = mulberry32(seed);
  const out = [...TOOLS];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (out.every((t, i) => t.name === TOOLS[i].name)) out.push(out.shift()!);
  return out;
}

export function maxTokensFor(effort: Effort): number {
  return effort === "xhigh" || effort === "max" ? 16000 : 4000;
}

export function buildTurn(side: Side, userText: string, ctx: TurnContext): BuiltRequest {
  if (side === "leaky") {
    const effort = LEAKY_EFFORT_SCHEDULE[ctx.turnIndex % LEAKY_EFFORT_SCHEDULE.length];
    return {
      system: buildLeakySystem(ctx.now, ctx.requestId),
      tools: shuffledTools(ctx.seed + ctx.turnIndex * 7919),
      effort,
      autoCache: false,
      maxTokens: maxTokensFor(effort),
      userContent: [{ type: "text", text: userText }],
    };
  }
  const userContent: Anthropic.TextBlockParam[] = [{ type: "text", text: userText }];
  // Volatile context goes after the cached prefix, in the conversation, never in system.
  if (ctx.turnIndex === 0) userContent.push({ type: "text", text: `(Context: today is ${ctx.runDate}.)` });
  return {
    system: buildTunedSystem(),
    tools: TOOLS,
    effort: TUNED_EFFORT,
    autoCache: true,
    maxTokens: maxTokensFor(TUNED_EFFORT),
    userContent,
  };
}

/** Rough token estimate (about 4 characters per token) for previews; live runs use real usage. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function prefixText(system: string, tools: Anthropic.Tool[]): string {
  return JSON.stringify(tools) + "\n" + system;
}

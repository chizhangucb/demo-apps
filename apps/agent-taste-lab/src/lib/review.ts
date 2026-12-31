import { readFileSync } from "node:fs";
import path from "node:path";
import { getMoment, type MomentId, type Tier } from "./moments";
import { MAX_INPUT_CHARS, type Finding, type Review, type ReviewResponse } from "./review-shared";

export { MAX_INPUT_CHARS, type Finding, type Review, type ReviewResponse };

export const MAX_OUTPUT_TOKENS = 4000;
export const DEFAULT_MODEL = "claude-sonnet-5-5";


export const SKILL_DIR = path.join(process.cwd(), "src", "skills", "emil");

export function readSkillFiles(dir = SKILL_DIR): { skill: string; standards: string } {
  return {
    skill: readFileSync(path.join(dir, "review-animations.SKILL.md"), "utf8"),
    standards: readFileSync(path.join(dir, "review-animations.STANDARDS.md"), "utf8"),
  };
}

/** System prompt: Emil's review-animations SKILL.md and STANDARDS.md verbatim, then a short output contract. */
export function buildSystemPrompt(files = readSkillFiles()): string {
  return `You are running Emil Kowalski's review-animations skill (github.com/emilkowalski/skills, MIT). The skill and its standards file follow verbatim.

<skill file="review-animations/SKILL.md">
${files.skill}
</skill>

<standards file="review-animations/STANDARDS.md">
${files.standards}
</standards>

The user has pasted animation code and is asking for a review, so skip the Initial Response line and review it now.
The code is a single pasted snippet with no file paths; cite the selector or property instead of file:line.
Return the review as JSON in the required schema: "findings" is Part 1 (one Before / After / Why row per issue, short code-like Before and After),
"tiers" is Part 2 grouped by impact tier in the skill's order (omit empty tiers), and "decision" is Block or Approve.`;
}

export const REVIEW_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["findings", "tiers", "decision"],
  properties: {
    findings: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["before", "after", "why"],
        properties: { before: { type: "string" }, after: { type: "string" }, why: { type: "string" } },
      },
    },
    tiers: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["tier", "points"],
        properties: { tier: { type: "string" }, points: { type: "array", items: { type: "string" } } },
      },
    },
    decision: { type: "string", enum: ["Block", "Approve"] },
  },
} as const;

export type ReviewRequest = { code: string; moment: MomentId };

export function validateRequest(body: unknown): { ok: true; value: ReviewRequest } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Send a JSON body with a code field." };
  const { code, moment } = body as Record<string, unknown>;
  if (typeof code !== "string" || code.trim().length === 0) return { ok: false, error: "Paste some CSS or JSX to review." };
  if (code.length > MAX_INPUT_CHARS) return { ok: false, error: `Keep it under ${MAX_INPUT_CHARS.toLocaleString("en-US")} characters (got ${code.length.toLocaleString("en-US")}).` };
  const m = typeof moment === "string" && getMoment(moment) ? (moment as MomentId) : "modal";
  return { ok: true, value: { code, moment: m } };
}

export function sampleReview(moment: MomentId): Review {
  const m = getMoment(moment)!;
  return {
    findings: m.fixes.map(({ before, after, why }) => ({ before, after, why })),
    tiers: m.sample.tiers,
    decision: m.sample.decision,
  };
}

export function parseReview(raw: unknown): Review | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.findings) || !Array.isArray(r.tiers)) return null;
  if (r.decision !== "Block" && r.decision !== "Approve") return null;
  const findings = r.findings.filter(
    (f): f is Finding => !!f && typeof f.before === "string" && typeof f.after === "string" && typeof f.why === "string",
  );
  const tiers = r.tiers.filter((t): t is Tier => !!t && typeof t.tier === "string" && Array.isArray(t.points));
  return { findings, tiers, decision: r.decision };
}

export type Env = Record<string, string | undefined>;
export type Reviewer = (code: string, env: Env) => Promise<{ review: Review; model: string; ms: number }>;

export function liveEnabled(env: Env): boolean {
  return Boolean(env.VERCEL || env.VERCEL_OIDC_TOKEN?.trim());
}

/** The whole /api/review flow, kept free of Next and the SDK so it can be unit tested. */
export async function handleReview(body: unknown, env: Env, reviewer: Reviewer): Promise<{ status: number; data: ReviewResponse }> {
  const v = validateRequest(body);
  if (!v.ok) return { status: 400, data: { mode: "error", error: v.error } };
  if (!liveEnabled(env)) {
    return {
      status: 200,
      data: { mode: "sample", review: sampleReview(v.value.moment), reason: "Live review is off on this deploy (the server has no AI Gateway access)." },
    };
  }
  try {
    const out = await reviewer(v.value.code, env);
    return { status: 200, data: { mode: "live", ...out } };
  } catch (err) {
    const status = typeof (err as { status?: unknown }).status === "number" ? (err as { status: number }).status : 502;
    return { status, data: { mode: "error", error: err instanceof Error ? err.message : String(err) } };
  }
}

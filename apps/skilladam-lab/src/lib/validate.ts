export const MAX_SKILL_CHARS = 6000;
export const MAX_SKILL_LINES = 80;

export interface RoundInput {
  step: "score" | "improve";
  skill: string[];
  goal: string;
  budget: number;
  scores: number[];
  notes: string[];
  avoid: string[];
}

/** Clamp a client payload before it reaches the model. Returns null if it is not usable. */
export function cleanRoundInput(body: unknown): RoundInput | null {
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return null;
  if (b.step !== "score" && b.step !== "improve") return null;
  if (typeof b.skill !== "string") return null;
  const text = b.skill.replace(/\r\n/g, "\n").trim();
  if (text.length < 10 || text.length > MAX_SKILL_CHARS) return null;
  const skill = text.split("\n");
  if (skill.length > MAX_SKILL_LINES) return null;
  const goal = typeof b.goal === "string" && b.goal.trim() ? b.goal.trim().slice(0, 200) : "Write code reviews that catch correctness bugs and say how to fix them.";
  const budget = Math.max(2, Math.min(16, Math.floor(Number(b.budget ?? 6)) || 6));
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);
  const scores = arr(b.scores).slice(0, 3).map((x) => Math.max(0, Math.min(1, Number(x) || 0)));
  const notes = arr(b.notes).slice(0, 3).map((x) => String(x).slice(0, 240));
  const avoid = arr(b.avoid).slice(0, 4).map((x) => String(x).slice(0, 240));
  if (b.step === "improve" && (scores.length !== 3 || notes.length !== 3)) return null;
  return { step: b.step, skill, goal, budget, scores, notes, avoid };
}

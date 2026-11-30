import { EFFORT_QUESTION, SCRIPT } from "@/data/scenario";
import { PRICING } from "@/data/pricing";
import { costUsd, ZERO, type Meters } from "./cost";
import { localDiff, snapshot, type PrefixSnapshot } from "./diagnose";
import { buildTurn, EFFORTS, estimateTokens, prefixText, type Side } from "./prompts";
import type { EffortRecord, RunRecord, TurnRow } from "./types";

/** Nominal reply size for the model; a placeholder, not a measurement. */
export const NOMINAL_REPLY_TOKENS = 250;

export const PLACEHOLDER_NOTE =
  "Placeholder, not measured. No API key was available when this app was built, so these rows are modeled: input sizes from a local estimate of the real prompts (about 4 characters per token), cache behavior from the documented rules, one API call per turn and a nominal 250 output tokens per reply. The miss explanations come from a real local diff of the prompts each side would send. Run live, or record a fixture with `bun run record`, for real numbers.";

/** Model one side of the run from the real prompts it would send. */
export function modelSide(side: Side, date: string): TurnRow[] {
  const rows: TurnRow[] = [];
  let prev: PrefixSnapshot | null = null;
  let conv = 0;
  let cached = 0;
  const messages: unknown[] = [];
  SCRIPT.forEach((user, turn) => {
    const built = buildTurn(side, user, {
      turnIndex: turn,
      now: `${date}T15:${String(10 + turn).padStart(2, "0")}:00.000Z`,
      requestId: `rq${side[0]}${turn}`.padEnd(8, "0"),
      seed: 20261130,
      runDate: date,
    });
    messages.push({ role: "user", content: built.userContent });
    const snap = snapshot(built.system, built.tools, built.effort, messages);
    const diagnosis = localDiff(prev, snap);
    conv += built.userContent.reduce((a, b) => a + estimateTokens(b.text), 0);
    const prompt = estimateTokens(prefixText(built.system, built.tools)) + conv;
    let meters: Meters;
    if (built.autoCache) {
      meters = { ...ZERO, cacheRead: cached, cacheWrite5m: prompt - cached, output: NOMINAL_REPLY_TOKENS };
      cached = prompt + NOMINAL_REPLY_TOKENS;
    } else {
      meters = { ...ZERO, uncachedInput: prompt, output: NOMINAL_REPLY_TOKENS };
    }
    conv += NOMINAL_REPLY_TOKENS;
    messages.push({ role: "assistant", content: "placeholder" });
    prev = snap;
    rows.push({
      turn,
      side,
      user,
      reply: "(Placeholder: no live reply recorded yet.)",
      meters,
      costUsd: costUsd(meters),
      latencyMs: 0,
      apiCalls: 1,
      toolCalls: [],
      effort: built.effort,
      diagnosis: { ...diagnosis, text: `${diagnosis.text} (Local prefix diff.)` },
    });
  });
  return rows;
}

export function placeholderRun(date: string): RunRecord {
  return { kind: "placeholder", date, model: PRICING.model, note: PLACEHOLDER_NOTE, leaky: modelSide("leaky", date), tuned: modelSide("tuned", date) };
}

export function placeholderEffort(date: string): EffortRecord {
  return {
    kind: "placeholder",
    date,
    model: PRICING.model,
    question: EFFORT_QUESTION,
    note: "Placeholder, not measured. No API key was available at build time, so no answers were recorded. Run the sweep live, or record it with `bun run record`.",
    rows: EFFORTS.map((effort) => ({
      effort,
      output: null,
      costUsd: null,
      latencyMs: null,
      answer: "(Not recorded yet. Run the sweep live to read the answer at this level.)",
    })),
  };
}

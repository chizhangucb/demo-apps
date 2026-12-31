import "server-only";
import { changedLines, diffLines, applyOps } from "@/lib/diff";
import { gate } from "@/lib/gate";
import { mean } from "@/lib/budget";
import { classify } from "@/lib/memory";
import type { RoundInput } from "@/lib/validate";
import { REVIEW_TASKS } from "@/data/review-tasks";
import { judge, propose, rollouts, type Ask } from "./claude";

/** The three built-in tasks every live round uses. */
export const LIVE_TASKS = [REVIEW_TASKS[0], REVIEW_TASKS[2], REVIEW_TASKS[3]];

export async function scoreSkill(ask: Ask, input: RoundInput) {
  const outputs = await rollouts(ask, input.skill, LIVE_TASKS);
  const graded = await judge(ask, LIVE_TASKS, outputs);
  return { tasks: LIVE_TASKS.map((t) => t.title), outputs: outputs.map((o) => o.slice(0, 700)), scores: graded.scores, notes: graded.notes, total: mean(graded.scores) };
}

export async function improveSkill(ask: Ask, input: RoundInput) {
  const args = { skill: input.skill, goal: input.goal, budget: input.budget, notes: input.notes, scores: input.scores, avoid: input.avoid };
  let proposal = await propose(ask, args);
  let next = applyOps(input.skill, proposal.ops);
  let changed = changedLines(input.skill, next);
  let retried = false;
  if (changed > input.budget) {
    // One retry that tells the model exactly what was refused. The size check itself is in code, not a promise from the model.
    retried = true;
    proposal = await propose(ask, { ...args, complaint: `it changed ${changed} lines but the budget is ${input.budget}. Make a smaller edit.` });
    next = applyOps(input.skill, proposal.ops);
    changed = changedLines(input.skill, next);
  }
  const diff = diffLines(input.skill, next);
  const before = mean(input.scores);
  if (changed > input.budget) {
    const verdict = gate(changed, input.budget, before, before);
    return { proposal, changed, retried, diff, verdict, after: null, memory: classify(verdict, []) };
  }
  const outputs = await rollouts(ask, next, LIVE_TASKS);
  const graded = await judge(ask, LIVE_TASKS, outputs);
  const verdict = gate(changed, input.budget, before, mean(graded.scores));
  const deltas = graded.scores.map((s, i) => s - input.scores[i]);
  return {
    proposal,
    changed,
    retried,
    diff,
    verdict,
    after: { scores: graded.scores, notes: graded.notes, total: mean(graded.scores), skill: next },
    memory: classify(verdict, deltas),
  };
}

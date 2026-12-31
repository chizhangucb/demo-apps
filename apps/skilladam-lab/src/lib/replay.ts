import type { DiffLine, Lines, MemoryEntry, Scenario } from "./types";
import { applyOps, changedLines, diffLines } from "./diff";
import { budgetFrom, budgetReason, mean, updateMoments, type Moments } from "./budget";
import { gate, type Verdict } from "./gate";
import { classify, remember } from "./memory";

export interface SaRound {
  round: number;
  /** Scores of the skill in force at the end of the round, per task. */
  scores: number[];
  total: number;
  /** Scores of the proposal tried this round. */
  proposalScores: number[];
  budget: number;
  budgetWhy: string;
  moments: Moments;
  changed: number;
  verdict: Verdict;
  diff: DiffLine[];
  skill: Lines;
  memory: MemoryEntry[];
  problem: string;
  fix: string;
}

export interface RwRound {
  round: number;
  scores: number[];
  total: number;
  changed: number;
  regressed: boolean;
  diff: DiffLine[];
  skill: Lines;
}

export interface Replay {
  scenario: Scenario;
  sa: SaRound[];
  rw: RwRound[];
  /** Index 0 is the starting skill. */
  summary: Summary;
}

export interface Summary {
  saBest: number;
  rwBest: number;
  saFinal: number;
  rwFinal: number;
  saRegressions: number;
  rwRegressions: number;
  saLines: number;
  rwLines: number;
  rejected: number;
}

export function runReplay(s: Scenario): Replay {
  const sa: SaRound[] = [];
  let skill = s.base;
  let scores = s.baseScores;
  let moments: Moments | null = null;
  let memory: MemoryEntry[] = [];
  sa.push({
    round: 0, scores, total: mean(scores), proposalScores: scores, budget: budgetFrom(null), budgetWhy: budgetReason(null, budgetFrom(null)), moments: { gain: 0, vol: 0 },
    changed: 0, verdict: { accepted: true }, diff: [], skill, memory, problem: "", fix: "",
  });
  s.sa.forEach((step, i) => {
    const budget = budgetFrom(moments);
    const why = budgetReason(moments, budget);
    const proposal = applyOps(skill, step.ops);
    const changed = changedLines(skill, proposal);
    const verdict = gate(changed, budget, mean(scores), mean(step.scores));
    const deltas = step.scores.map((v, k) => v - scores[k]);
    moments = updateMoments(moments, deltas);
    const { outcome, why: ow } = classify(verdict, deltas);
    memory = remember(memory, { id: `m${i + 1}`, round: i + 1, problem: step.problem, fix: step.fix, outcome, why: ow });
    const diff = diffLines(skill, proposal);
    if (verdict.accepted) {
      skill = proposal;
      scores = step.scores;
    }
    sa.push({
      round: i + 1, scores, total: mean(scores), proposalScores: step.scores, budget, budgetWhy: why, moments, changed, verdict, diff, skill, memory,
      problem: step.problem, fix: step.fix,
    });
  });

  const rw: RwRound[] = [{ round: 0, scores: s.baseScores, total: mean(s.baseScores), changed: 0, regressed: false, diff: [], skill: s.base }];
  s.rw.forEach((step, i) => {
    const prev = rw[i];
    const total = mean(step.scores);
    rw.push({
      round: i + 1, scores: step.scores, total, changed: changedLines(prev.skill, step.skill), regressed: total < prev.total - 1e-9,
      diff: diffLines(prev.skill, step.skill), skill: step.skill,
    });
  });

  const best = (xs: { total: number }[]) => Math.max(...xs.map((x) => x.total));
  const summary: Summary = {
    saBest: best(sa),
    rwBest: best(rw),
    saFinal: sa[sa.length - 1].total,
    rwFinal: rw[rw.length - 1].total,
    saRegressions: sa.slice(1).filter((r) => r.total < sa[r.round - 1].total - 1e-9).length,
    rwRegressions: rw.filter((r) => r.regressed).length,
    saLines: sa.reduce((n, r) => n + (r.verdict.accepted ? r.changed : 0), 0),
    rwLines: rw.reduce((n, r) => n + r.changed, 0),
    rejected: sa.slice(1).filter((r) => !r.verdict.accepted).length,
  };
  return { scenario: s, sa, rw, summary };
}

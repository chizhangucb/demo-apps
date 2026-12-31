import { describe, expect, test } from "bun:test";
import { applyOps, changedLines, diffLines } from "@/lib/diff";
import { budgetFrom, updateMoments, MAX_BUDGET, MIN_BUDGET, START_BUDGET } from "@/lib/budget";
import { gate } from "@/lib/gate";
import { classify } from "@/lib/memory";
import { runReplay } from "@/lib/replay";
import { SCENARIOS } from "@/data/scenarios";

describe("diff", () => {
  test("counts added and removed lines exactly", () => {
    const a = ["a", "b", "c"];
    const b = ["a", "x", "y", "c"];
    const d = diffLines(a, b);
    expect(d.filter((l) => l.kind === "del").map((l) => l.text)).toEqual(["b"]);
    expect(d.filter((l) => l.kind === "add").map((l) => l.text)).toEqual(["x", "y"]);
    expect(changedLines(a, b)).toBe(3);
    expect(changedLines(a, a)).toBe(0);
  });
  test("applyOps applies several edits against original indexes", () => {
    const out = applyOps(["a", "b", "c", "d"], [{ at: 1, remove: 1, insert: ["B"] }, { at: 3, remove: 0, insert: ["x"] }]);
    expect(out).toEqual(["a", "B", "c", "x", "d"]);
  });
});

describe("budget", () => {
  test("starts at the default", () => expect(budgetFrom(null)).toBe(START_BUDGET));
  test("steady gains raise it, noisy gains lower it", () => {
    const steady = budgetFrom(updateMoments(null, [0.2, 0.2, 0.2, 0.2]));
    const noisy = budgetFrom(updateMoments(null, [0.5, -0.4, 0.4, -0.5]));
    expect(steady).toBeGreaterThan(START_BUDGET);
    expect(noisy).toBeLessThan(START_BUDGET);
  });
  test("is clamped", () => {
    expect(budgetFrom({ gain: 5, vol: 0 })).toBe(MAX_BUDGET);
    expect(budgetFrom({ gain: -1, vol: 1 })).toBe(MIN_BUDGET);
  });
  test("history weighs on the next value", () => {
    const a = updateMoments(null, [0.2, 0.2]);
    const b = updateMoments(a, [0, 0]);
    expect(b.gain).toBeCloseTo(0.6 * 0.2, 6);
  });
});

describe("gate and memory", () => {
  test("rejects over budget and score drops, accepts the rest", () => {
    expect(gate(9, 8, 0.4, 0.6)).toMatchObject({ accepted: false, reason: "size" });
    expect(gate(3, 8, 0.4, 0.3)).toMatchObject({ accepted: false, reason: "score" });
    expect(gate(3, 8, 0.4, 0.4)).toEqual({ accepted: true });
  });
  test("a kept fix, a mixed fix and a reverted fix", () => {
    expect(classify({ accepted: true }, [0.2, 0, 0]).outcome).toBe("kept");
    expect(classify({ accepted: true }, [0.3, -0.1, 0]).outcome).toBe("mixed");
    expect(classify(gate(20, 8, 0, 1), [0.5]).outcome).toBe("reverted");
  });
});

describe("replay data", () => {
  for (const s of SCENARIOS) {
    test(`${s.id}: totals equal the mean of task scores and the skill only changes when accepted`, () => {
      const r = runReplay(s);
      for (const row of r.sa) expect(row.total).toBeCloseTo(row.scores.reduce((x, y) => x + y, 0) / row.scores.length, 9);
      r.sa.slice(1).forEach((row, i) => {
        const prev = r.sa[i];
        if (row.verdict.accepted) expect(row.skill).not.toEqual(prev.skill);
        else expect(row.skill).toEqual(prev.skill);
        expect(row.scores).toHaveLength(s.tasks.length);
      });
      expect(r.sa).toHaveLength(s.sa.length + 1);
      expect(r.rw).toHaveLength(s.rw.length + 1);
    });
  }
  test("code review: SkillAdam-style ends higher with fewer regressions, one size reject and one score reject", () => {
    const r = runReplay(SCENARIOS[0]);
    expect(r.summary.saFinal).toBeGreaterThan(r.summary.rwFinal);
    expect(r.summary.saRegressions).toBe(0);
    expect(r.summary.rwRegressions).toBeGreaterThan(0);
    const reasons = r.sa.slice(1).flatMap((x) => (x.verdict.accepted ? [] : [x.verdict.reason]));
    expect(reasons).toEqual(["size", "score"]);
    expect(r.summary.rwLines).toBeGreaterThan(r.summary.saLines);
  });
});

import { cleanRoundInput } from "@/lib/validate";
import { improveSkill } from "@/server/round";
import type { Ask } from "@/server/claude";

describe("live round", () => {
  test("input is clamped and checked", () => {
    expect(cleanRoundInput({ step: "score", skill: "x" })).toBeNull();
    expect(cleanRoundInput({ step: "score", skill: "x".repeat(6001) })).toBeNull();
    expect(cleanRoundInput({ step: "nope", skill: "x".repeat(20) })).toBeNull();
    expect(cleanRoundInput({ step: "improve", skill: "x".repeat(20) })).toBeNull();
    const ok = cleanRoundInput({ step: "score", skill: "# Skill\nBe nice to everyone.", budget: 99 });
    expect(ok?.budget).toBe(16);
    expect(ok?.skill).toHaveLength(2);
  });

  const input = { step: "improve" as const, skill: ["# Skill", "Review code.", "Be nice."], goal: "g", budget: 3, scores: [0.2, 0.2, 0.2], notes: ["a", "b", "c"], avoid: [] };

  test("an over-budget proposal is rejected in code, even after a retry, and is not re-scored", async () => {
    let calls = 0;
    const big = JSON.stringify({ problem: "p", fix: "f", ops: [{ at: 1, remove: 2, insert: ["a", "b", "c", "d", "e"] }] });
    const ask: Ask = async () => (++calls, big);
    const r = await improveSkill(ask, input);
    expect(r.verdict).toMatchObject({ accepted: false, reason: "size" });
    expect(r.after).toBeNull();
    expect(r.retried).toBe(true);
    expect(calls).toBe(2);
  });

  test("a small edit is applied, re-scored and gated by score", async () => {
    const answers = [
      JSON.stringify({ problem: "p", fix: "f", ops: [{ at: 2, remove: 0, insert: ["Check null values."] }] }),
      "rollout one",
      "rollout two",
      "rollout three",
      JSON.stringify({ items: [{ score: 0.6, note: "n1" }, { score: 0.4, note: "n2" }, { score: 0.5, note: "n3" }] }),
    ];
    const ask: Ask = async () => answers.shift() ?? "";
    const r = await improveSkill(ask, input);
    expect(r.changed).toBe(1);
    expect(r.verdict.accepted).toBe(true);
    expect(r.after?.skill).toEqual(["# Skill", "Review code.", "Check null values.", "Be nice."]);
    expect(r.after?.total).toBeCloseTo(0.5, 6);
    expect(r.memory.outcome).toBe("kept");
  });
});

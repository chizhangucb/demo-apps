import { describe, expect, test } from "bun:test";
import { DT, scriptedHand, type Vec } from "../src/lib/arm";
import { LabSession, NORM_DEMOS, hgDaggerFilter, type StepRec } from "../src/lib/session";
import { Trainer } from "../src/lib/trainer";

const step = (human: boolean, v: number): StepRec => ({ x: new Array(12).fill(v), a: [v, v], human });

describe("HG-DAgger data filter", () => {
  test("keeps only human steps of successful episodes", () => {
    const kept = hgDaggerFilter([
      { success: true, steps: [step(true, 1), step(false, 2), step(true, 3)] },
      { success: false, steps: [step(true, 4), step(true, 5)] },
      { success: true, steps: [step(false, 6)] },
    ]);
    expect(kept.map((s) => s.a[0])).toEqual([1, 3]);
  });
});

/** Drive a session with a scripted person; optionally a synchronous trainer. */
function run(seconds: number, trainer: Trainer | null, takeoverAfter = 60) {
  const rows: number[] = [];
  let normCalls = 0;
  const s = new LabSession(11, {
    onNorm: (n) => {
      normCalls += 1;
      trainer?.setNorm(n);
    },
    onData: (X, Y) => {
      rows.push(Y.length / 2);
      trainer?.addData(X, Y);
    },
  });
  let start: Vec | null = null;
  let k = 0;
  let ep = -1;
  for (let i = 0; i < seconds / DT; i++) {
    const t = i * DT * 1000;
    if (trainer?.norm && i % 3 === 0) {
      trainer.train(40);
      s.setWeights({ params: trainer.params.slice(), version: i, producedAt: t });
      s.setTrainStats({ loss: trainer.lossEma, ups: 400, examplesPerSec: 0, size: trainer.size });
    }
    if (s.log.episodes.length !== ep) {
      ep = s.log.episodes.length;
      start = null;
      k = 0;
    }
    let active = false;
    if (s.phase === "run") {
      if (s.mode === "demo") active = true;
      else if (++k > takeoverAfter) active = true;
    }
    let hand: Vec | null = null;
    if (active) {
      if (!start) {
        start = s.tip();
        k = 0;
      }
      hand = scriptedHand(start, s.target, k++, 0.6);
    }
    s.step({ active, hand }, t);
  }
  return { s, rows, normCalls };
}

describe("session", () => {
  test("normalization is fixed once, after the required successful demos", () => {
    const { s, rows, normCalls } = run(25, null);
    expect(normCalls).toBe(1);
    expect(s.successfulDemos).toBeGreaterThanOrEqual(NORM_DEMOS);
    expect(rows.length).toBeGreaterThan(0);
    expect(s.log.episodes.every((e) => e.start === "demo")).toBe(true);
    // without weights the policy never starts
    expect(s.mode).toBe("demo");
    const kinds = new Set(s.log.segments.map((g) => g.who));
    expect(kinds.has("demo")).toBe(true);
    expect(kinds.has("reset")).toBe(true);
  });

  test("loss falls on scripted demos and the policy takes over episodes", () => {
    const trainer = new Trainer(3);
    const { s } = run(60, trainer);
    expect(trainer.lossEma).toBeLessThan(0.35);
    const pol = s.log.episodes.filter((e) => e.start === "policy");
    expect(pol.length).toBeGreaterThan(3);
    expect(s.log.segments.some((g) => g.who === "policy")).toBe(true);
    expect(s.log.segments.some((g) => g.who === "takeover")).toBe(true);
  }, 60_000);
});

describe("trainer", () => {
  test("loss on scripted demos falls well below its starting value", () => {
    const trainer = new Trainer(3);
    const fed = new LabSession(11, {
      onNorm: (n) => trainer.setNorm(n),
      onData: (X, Y) => trainer.addData(X, Y),
    });
    let start: Vec | null = null;
    let k = 0;
    let ep = -1;
    for (let i = 0; i < 25 / DT; i++) {
      if (fed.log.episodes.length !== ep) {
        ep = fed.log.episodes.length;
        start = null;
      }
      const active = fed.phase === "run";
      if (active && !start) {
        start = fed.tip();
        k = 0;
      }
      fed.step({ active, hand: active ? scriptedHand(start!, fed.target, k++, 0.6) : null }, i * DT * 1000);
    }
    expect(trainer.size).toBeGreaterThan(100);
    const first = trainer.train(5);
    trainer.train(1500);
    const late = trainer.train(50);
    expect(late).toBeLessThan(first * 0.3);
  }, 60_000);
});

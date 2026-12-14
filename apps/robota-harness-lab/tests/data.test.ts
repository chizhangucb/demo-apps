import { describe, expect, test } from "bun:test";
import {
  CONSOLIDATION, COST, LIBERO, MODELS, ROBODOJO, ROBOWILD_DEV, ROBOWILD_FINAL, TASK_SPOTLIGHT,
  pct, ratio, reduction,
} from "../src/lib/data";

const opus = MODELS.find((m) => m.id === "opus")!.results;
const metric = (b: "none" | "pre", k: string) => COST[b].metrics.find((m) => m.key === k)!;

describe("counts match percentages", () => {
  test("RoboDojo has 340 episodes", () => {
    expect(ROBODOJO.configurations * ROBODOJO.episodesPerConfig).toBe(ROBODOJO.episodes);
    expect(ROBODOJO.tasks + ROBODOJO.variants).toBe(ROBODOJO.configurations);
  });
  test("every published count agrees with its success rate", () => {
    for (const m of MODELS)
      for (const r of Object.values(m.results))
        if (r?.count !== undefined) expect(pct(r.count, 340)).toBeCloseTo(r.success, 1);
  });
  test("Opus 31, 131, 168 of 340", () => {
    expect(pct(31, 340)).toBe(9.1);
    expect(pct(131, 340)).toBe(38.5);
    expect(pct(168, 340)).toBe(49.4);
  });
  test("consolidation: 67 gained minus 30 lost is 37 extra", () => {
    expect(CONSOLIDATION.gained - CONSOLIDATION.lost).toBe(CONSOLIDATION.extraSuccesses);
    expect(opus.harness!.count! - opus.pre!.count!).toBe(CONSOLIDATION.extraSuccesses);
  });
  test("Make Kong and Tic Tac Toe account for 17 extra successes", () => {
    const [kong, ttt] = TASK_SPOTLIGHT;
    expect(kong.after - kong.before + (ttt.after - ttt.before)).toBe(17);
  });
  test("RoboWild native success percentages", () => {
    expect(pct(ROBOWILD_FINAL.harness.successes, 40)).toBe(15);
    expect(pct(ROBOWILD_FINAL.pre.successes, 40)).toBe(5);
    expect(pct(ROBOWILD_FINAL.scratch.successes, 40)).toBe(2.5);
  });
  test("RoboWild dev curves end at the paper's stated values and never fall", () => {
    expect(ROBOWILD_DEV.harness.at(-1)).toBe(0.682);
    expect(ROBOWILD_DEV.pre.at(-1)).toBe(0.463);
    expect(ROBOWILD_DEV.scratch.at(-1)).toBe(0.412);
    for (const s of Object.values(ROBOWILD_DEV)) for (let i = 1; i < s.length; i++) expect(s[i]).toBeGreaterThanOrEqual(s[i - 1]);
  });
  test("LIBERO", () => {
    expect(pct(LIBERO.opus.before.n, 50)).toBe(56);
    expect(pct(LIBERO.opus.after.n, 50)).toBe(80);
    expect(Math.round(pct(LIBERO.qwen.before.n, 48))).toBe(2);
    expect(Math.round(pct(LIBERO.qwen.after.n, 48))).toBe(38);
  });
});

describe("ratio math", () => {
  test("2.44x faster and 62.2% cheaper vs no harness", () => {
    expect(ratio(metric("none", "time").before, metric("none", "time").after)).toBe(2.44);
    expect(reduction(metric("none", "cost").before, metric("none", "cost").after)).toBe(62.2);
  });
  test("1.49x faster, 45.5% cheaper, 67.6% fewer output tokens vs pre-training", () => {
    expect(ratio(metric("pre", "time").before, metric("pre", "time").after)).toBe(1.49);
    expect(reduction(metric("pre", "cost").before, metric("pre", "cost").after)).toBe(45.5);
    expect(reduction(metric("pre", "out").before, metric("pre", "out").after)).toBe(67.6);
  });
  test("native control steps fall 25.6%", () => {
    expect(reduction(metric("pre", "steps").before, metric("pre", "steps").after)).toBe(25.6);
  });
  test("output per decision is roughly output tokens over decisions", () => {
    expect(Math.round(metric("pre", "out").before / metric("pre", "decisions").before / 10) * 10).toBe(2840);
    expect(Math.round(metric("pre", "out").after / metric("pre", "decisions").after / 5) * 5).toBe(325);
  });
});

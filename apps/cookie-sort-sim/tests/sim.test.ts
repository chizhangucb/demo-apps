import { beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import loadMujoco, { type MainModule, type MjModel } from "@mujoco/mujoco";
import { IkSolver, type Vec3 } from "@/sim/ik";
import { compileScene, meshNames } from "@/sim/load";
import { BELT, BOX, BOXES } from "@/sim/scene";
import { CookieSim, DEFAULTS, LIMITS, type Params } from "@/sim/sim";

let mj: MainModule;
let model: MjModel;

beforeAll(async () => {
  mj = await loadMujoco();
  const xml = readFileSync("public/yam/yam.xml", "utf8");
  model = compileScene(mj, xml, new Map(meshNames(xml).map((n) => [n, readFileSync(`public/yam/assets/${n}`)])));
});

/** Run until `count` cookies have been scored. */
function run(params: Partial<Params>, count = 10) {
  const sim = new CookieSim(mj, model, { ...DEFAULTS, ...params });
  const total = () => sim.score.sorted + sim.score.missed + sim.score.wrong;
  while (total() < count && sim.time < 200) sim.step(0.1);
  const result = { ...sim.score, total: total(), spawned: sim.spawned, lastPick: sim.lastPick };
  sim.dispose();
  return result;
}

describe("controller and physics", () => {
  test("default settings sort at least 8 of 10", () => {
    const r = run({});
    expect(r.total).toBeGreaterThanOrEqual(10);
    expect(r.sorted).toBeGreaterThanOrEqual(8);
  });

  test.each([0.04, 0.12])("the default aim still sorts at belt speed %p", (speed) => {
    expect(run({ speed }).sorted).toBeGreaterThanOrEqual(8);
  });

  test("no aim ahead on a fast belt misses behind", () => {
    const r = run({ speed: 0.12, aim: 0 });
    expect(r.missed).toBeGreaterThanOrEqual(8);
    expect(r.lastPick?.side).toBe("behind");
  });

  test("aiming too far ahead misses ahead", () => {
    const r = run({ aim: LIMITS.aim.max });
    expect(r.missed).toBeGreaterThanOrEqual(8);
    expect(r.lastPick?.side).toBe("ahead");
  });

  test("crowded fast cookies outrun the arm", () => {
    expect(run({ speed: LIMITS.speed.max, spacing: LIMITS.spacing.min }, 20).missed).toBeGreaterThan(3);
  });
});

describe("scoring and spawning", () => {
  test("every spawned cookie is scored at most once", () => {
    const r = run({}, 16);
    expect(r.total).toBeLessThanOrEqual(r.spawned);
  });

  test("cookies spawn one spacing apart", () => {
    const sim = new CookieSim(mj, model, { ...DEFAULTS, speed: 0.1, spacing: 0.25 });
    sim.step(10.1);
    expect(sim.spawned).toBe(5);
    sim.dispose();
  });

  test("reset clears the score", () => {
    const sim = new CookieSim(mj, model);
    sim.step(20);
    sim.reset();
    expect(sim.score).toEqual({ sorted: 0, missed: 0, wrong: 0 });
    expect(sim.time).toBe(0);
    sim.dispose();
  });
});

test("inverse kinematics reaches the belt and both boxes within 1 cm", () => {
  const ik = new IkSolver(mj, model);
  const targets: Vec3[] = [-0.17, 0, 0.14].map((y) => [BELT.x, y, BELT.top + 0.01]);
  for (const b of Object.values(BOXES)) targets.push([b.x, b.y, BOX.height + 0.07]);
  for (const t of targets) expect(ik.solve(t).error).toBeLessThan(0.01);
  ik.delete();
});

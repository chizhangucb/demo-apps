import { describe, expect, test } from "bun:test";
import {
  DT,
  L1,
  L2,
  SUCCESS_DWELL,
  SUCCESS_RADIUS,
  followAction,
  forwardKinematics,
  homePose,
  inverseKinematics,
  isInside,
  makeRng,
  randomTarget,
  scriptedHand,
  stepArm,
  tipDistance,
} from "../src/lib/arm";

describe("forward kinematics", () => {
  test("straight arm along x reaches L1 + L2", () => {
    const { elbow, tip } = forwardKinematics(0, 0);
    expect(elbow.x).toBeCloseTo(L1);
    expect(tip.x).toBeCloseTo(L1 + L2);
    expect(tip.y).toBeCloseTo(0);
  });

  test("elbow bent 90 degrees, arm pointing up", () => {
    const { elbow, tip } = forwardKinematics(Math.PI / 2, -Math.PI / 2);
    expect(elbow.x).toBeCloseTo(0);
    expect(elbow.y).toBeCloseTo(L1);
    expect(tip.x).toBeCloseTo(L2);
    expect(tip.y).toBeCloseTo(L1);
  });

  test("inverse kinematics round-trips for reachable points", () => {
    for (const p of [
      { x: 0.8, y: 0.9 },
      { x: -1.1, y: 0.4 },
      { x: 0.2, y: 1.5 },
    ]) {
      for (const sign of [-1, 1]) {
        const q = inverseKinematics(p, sign);
        const { tip } = forwardKinematics(q.q1, q.q2);
        expect(tip.x).toBeCloseTo(p.x, 5);
        expect(tip.y).toBeCloseTo(p.y, 5);
      }
    }
  });
});

describe("success check", () => {
  test("inside only within the success radius", () => {
    const s = { q1: 0.3, q2: 0.6, dq1: 0, dq2: 0 };
    const { tip } = forwardKinematics(s.q1, s.q2);
    expect(isInside(s, tip)).toBe(true);
    expect(isInside(s, { x: tip.x + SUCCESS_RADIUS * 0.9, y: tip.y })).toBe(true);
    expect(isInside(s, { x: tip.x + SUCCESS_RADIUS * 1.1, y: tip.y })).toBe(false);
  });

  test("the scripted person reaches random targets in time", () => {
    const rng = makeRng(5);
    for (let e = 0; e < 20; e++) {
      let s = homePose(rng);
      const target = randomTarget(rng, s);
      const start = forwardKinematics(s.q1, s.q2).tip;
      let dwell = 0;
      let k = 0;
      for (; k < 8 / DT && dwell < SUCCESS_DWELL; k++) {
        s = stepArm(s, followAction(s, scriptedHand(start, target, k, 0.6)));
        dwell = isInside(s, target) ? dwell + 1 : 0;
      }
      expect(dwell).toBe(SUCCESS_DWELL);
      expect(tipDistance(s, target)).toBeLessThan(SUCCESS_RADIUS);
    }
  });
});

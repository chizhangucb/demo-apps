// Two-link planar arm, written from scratch for this demo.
// World units: base at (0, 0), y points up. Control runs at 30 Hz.

export const L1 = 1.0;
export const L2 = 0.75;
export const DT = 1 / 30;
export const MAX_VEL = 2.5; // rad/s per joint
export const MAX_DELTA = 0.5; // max change in joint velocity per step (the action)
export const KP = 5; // gain of the human follow controller
export const SUCCESS_RADIUS = 0.13;
export const SUCCESS_DWELL = 6; // steps inside the radius (0.2 s)
export const EPISODE_STEPS = 240; // 8 s time limit
export const FEATURES = 12;
export const ACTIONS = 2;

export interface ArmState {
  q1: number;
  q2: number;
  dq1: number;
  dq2: number;
}

export interface Vec {
  x: number;
  y: number;
}

export type Rng = () => number;

/** Small seeded PRNG (mulberry32) so tests and recordings are repeatable. */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, lo: number, hi: number) =>
  v < lo ? lo : v > hi ? hi : v;

export function wrapAngle(a: number): number {
  let r = (a + Math.PI) % (2 * Math.PI);
  if (r < 0) r += 2 * Math.PI;
  return r - Math.PI;
}

/** Forward kinematics: elbow and tip positions. */
export function forwardKinematics(q1: number, q2: number): { elbow: Vec; tip: Vec } {
  const elbow = { x: L1 * Math.cos(q1), y: L1 * Math.sin(q1) };
  const tip = {
    x: elbow.x + L2 * Math.cos(q1 + q2),
    y: elbow.y + L2 * Math.sin(q1 + q2),
  };
  return { elbow, tip };
}

/** Inverse kinematics toward a point, keeping the requested elbow side. */
export function inverseKinematics(p: Vec, elbowSign: number): { q1: number; q2: number } {
  const minR = Math.abs(L1 - L2) + 1e-3;
  const maxR = L1 + L2 - 1e-3;
  let d = Math.hypot(p.x, p.y);
  const angle = d < 1e-6 ? Math.PI / 2 : Math.atan2(p.y, p.x);
  d = clamp(d, minR, maxR);
  const c2 = clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
  const q2 = (elbowSign >= 0 ? 1 : -1) * Math.acos(c2);
  const q1 = angle - Math.atan2(L2 * Math.sin(q2), L1 + L2 * Math.cos(q2));
  return { q1, q2 };
}

/** Apply an action (change in joint velocity) for one control step. */
export function stepArm(s: ArmState, a: [number, number]): ArmState {
  const a1 = clamp(a[0], -MAX_DELTA, MAX_DELTA);
  const a2 = clamp(a[1], -MAX_DELTA, MAX_DELTA);
  const dq1 = clamp(s.dq1 + a1, -MAX_VEL, MAX_VEL);
  const dq2 = clamp(s.dq2 + a2, -MAX_VEL, MAX_VEL);
  return { q1: s.q1 + dq1 * DT, q2: s.q2 + dq2 * DT, dq1, dq2 };
}

/** The action a person produces by dragging the tip toward `hand`. */
export function followAction(s: ArmState, hand: Vec): [number, number] {
  const sign = Math.sin(s.q2) >= 0 ? 1 : -1;
  const goal = inverseKinematics(hand, sign);
  const v1 = clamp(KP * wrapAngle(goal.q1 - s.q1), -MAX_VEL, MAX_VEL);
  const v2 = clamp(KP * wrapAngle(goal.q2 - s.q2), -MAX_VEL, MAX_VEL);
  return [
    clamp(v1 - s.dq1, -MAX_DELTA, MAX_DELTA),
    clamp(v2 - s.dq2, -MAX_DELTA, MAX_DELTA),
  ];
}

/** Braking action used when nobody is driving the arm. */
export function brakeAction(s: ArmState): [number, number] {
  return [
    clamp(-s.dq1, -MAX_DELTA, MAX_DELTA),
    clamp(-s.dq2, -MAX_DELTA, MAX_DELTA),
  ];
}

/**
 * Policy input: joint angles (as cos/sin), joint velocities, target, the
 * tip-to-target error, and that error mapped into joint space (Jacobian transpose).
 */
export function features(s: ArmState, target: Vec): number[] {
  const { tip } = forwardKinematics(s.q1, s.q2);
  const ex = target.x - tip.x;
  const ey = target.y - tip.y;
  const s12 = Math.sin(s.q1 + s.q2);
  const c12 = Math.cos(s.q1 + s.q2);
  // Jacobian columns: d tip / d q1 = (-y_tip, x_tip), d tip / d q2 = (-L2 s12, L2 c12)
  const g1 = -tip.y * ex + tip.x * ey;
  const g2 = -L2 * s12 * ex + L2 * c12 * ey;
  return [
    Math.cos(s.q1),
    Math.sin(s.q1),
    Math.cos(s.q2),
    Math.sin(s.q2),
    s.dq1,
    s.dq2,
    target.x,
    target.y,
    ex,
    ey,
    g1,
    g2,
  ];
}

export function tipDistance(s: ArmState, target: Vec): number {
  const { tip } = forwardKinematics(s.q1, s.q2);
  return Math.hypot(tip.x - target.x, tip.y - target.y);
}

export function isInside(s: ArmState, target: Vec): boolean {
  return tipDistance(s, target) < SUCCESS_RADIUS;
}

/** Folded start pose with a little noise. */
export function homePose(rng: Rng): ArmState {
  return {
    q1: Math.PI / 2 + (rng() - 0.5) * 1.0,
    q2: -1.5 - rng() * 0.8,
    dq1: 0,
    dq2: 0,
  };
}

/** Random reachable target in the upper half, not too close to the start tip. */
export function randomTarget(rng: Rng, start: ArmState): Vec {
  const { tip } = forwardKinematics(start.q1, start.q2);
  for (let i = 0; i < 100; i++) {
    const r = 0.6 + rng() * 1.0;
    const th = Math.PI * (0.12 + rng() * 0.76);
    const p = { x: r * Math.cos(th), y: r * Math.sin(th) };
    if (Math.hypot(p.x - tip.x, p.y - tip.y) > 0.5) return p;
  }
  return { x: 1.2, y: 0.8 };
}

/**
 * Scripted "person": moves the hand from the start tip toward the target at a
 * steady speed, with a slight wobble. Used for tests and the sample session.
 */
export function scriptedHand(start: Vec, target: Vec, stepIndex: number, wobble: number): Vec {
  const speed = 1.3; // units per second
  const d = Math.hypot(target.x - start.x, target.y - start.y);
  const f = Math.min(1, (stepIndex * DT * speed) / Math.max(d, 1e-6));
  const w = Math.sin(stepIndex * 0.35) * wobble * (1 - f);
  return {
    x: start.x + f * (target.x - start.x) - w * (target.y - start.y) * 0.3,
    y: start.y + f * (target.y - start.y) + w * (target.x - start.x) * 0.3,
  };
}

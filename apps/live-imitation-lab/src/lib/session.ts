// The live imitation loop for the sim arm: episodes, who is driving, the
// HG-DAgger data rule, normalization hand-off and the session log.

import {
  ACTIONS,
  DT,
  EPISODE_STEPS,
  FEATURES,
  SUCCESS_DWELL,
  brakeAction,
  features,
  followAction,
  forwardKinematics,
  homePose,
  isInside,
  makeRng,
  randomTarget,
  stepArm,
  type ArmState,
  type Rng,
  type Vec,
} from "./arm";
import { computeNorm, policyAction, type Norm } from "./trainer";

export type Who = "demo" | "policy" | "takeover" | "reset";
export const WHO_CODE: Record<Who, number> = { demo: 1, policy: 2, takeover: 3, reset: 4 };
export const CODE_WHO: (Who | null)[] = [null, "demo", "policy", "takeover", "reset"];

/** Successful demos before the normalization is fixed (the paper uses 10 on real robots). */
export const NORM_DEMOS = 5;
/** Policy starts the episodes once the training loss (normalized MSE) is below this. */
export const LOSS_START = 0.35;
export const RESET_STEPS = 18;
/** Demo episodes time out this many steps after the person first grabs the arm. */
export const DEMO_STEPS = 300;
/** Fraction of the way the smoothed hand moves toward the pointer each step. */
export const HAND_SMOOTHING = 0.25;

export interface Segment {
  who: Who;
  t0: number;
  t1: number;
}

export interface EpisodeRec {
  id: number;
  t0: number;
  t1: number;
  start: "demo" | "policy";
  success: boolean;
  tookOver: boolean;
}

export interface StepRec {
  x: number[];
  a: [number, number];
  human: boolean;
}

export interface Input {
  /** A person is driving the arm (dragging, or holding Space / Take over). */
  active: boolean;
  /** Where the person wants the tip to go, in world units. */
  hand: Vec | null;
}

export interface Weights {
  params: Float32Array;
  version: number;
  /** When the learner produced these weights, on the session clock (ms). */
  producedAt: number;
}

export interface TrainStats {
  loss: number;
  ups: number;
  examplesPerSec: number;
  size: number;
}

/** HG-DAgger rule: train only on the human steps of successful episodes. */
export function hgDaggerFilter(episodes: { success: boolean; steps: StepRec[] }[]): StepRec[] {
  const out: StepRec[] = [];
  for (const ep of episodes) {
    if (!ep.success) continue;
    for (const s of ep.steps) if (s.human) out.push(s);
  }
  return out;
}

export function packRows(steps: StepRec[]): { X: Float32Array; Y: Float32Array } {
  const X = new Float32Array(steps.length * FEATURES);
  const Y = new Float32Array(steps.length * ACTIONS);
  steps.forEach((s, r) => {
    X.set(s.x, r * FEATURES);
    Y.set(s.a, r * ACTIONS);
  });
  return { X, Y };
}

export interface Snapshot {
  t: number;
  loss: number;
  ups: number;
  eps: number;
  ageMs: number;
  version: number;
  size: number;
  demos: number;
  mode: "demo" | "policy";
  normFixed: boolean;
  queryMs: number;
  takeoverAgeMs: number;
}

export interface SessionLog {
  /** Frames at 30 Hz: t(ms), q1, q2, tx, ty, who, hx, hy (NaN hand is stored as 99). */
  frames: number[];
  snaps: Snapshot[];
  segments: Segment[];
  episodes: EpisodeRec[];
  firstDemoAt: number | null;
  firstAutoSuccessAt: number | null;
}

export const FRAME_FIELDS = 8;

export interface Callbacks {
  onNorm?: (norm: Norm) => void;
  onData?: (X: Float32Array, Y: Float32Array) => void;
}

export class LabSession {
  arm: ArmState;
  target: Vec;
  mode: "demo" | "policy" = "demo";
  phase: "run" | "reset" = "run";
  who: Who | null = null;
  hand: Vec | null = null;
  norm: Norm | null = null;
  weights: Weights | null = null;
  train: TrainStats = { loss: NaN, ups: 0, examplesPerSec: 0, size: 0 };
  successfulDemos = 0;
  queryMs = 0;
  lastAgeMs = NaN;
  takeoverAges: number[] = [];
  log: SessionLog = {
    frames: [],
    snaps: [],
    segments: [],
    episodes: [],
    firstDemoAt: null,
    firstAutoSuccessAt: null,
  };

  private rng: Rng;
  private cb: Callbacks;
  private steps: StepRec[] = [];
  private epId = 0;
  private epStart: "demo" | "policy" = "demo";
  private epT0 = 0;
  private epStarted = false;
  private epStepCount = 0;
  private dwell = 0;
  private tookOver = false;
  private resetCount = 0;
  private resetFrom: ArmState | null = null;
  private resetTo: ArmState | null = null;
  private preNormBuffer: StepRec[] = [];
  private lastSnapAt = -Infinity;
  private wasHuman = false;
  private smoothHand: Vec | null = null;
  t = 0;

  constructor(seed = 1, cb: Callbacks = {}) {
    this.rng = makeRng(seed);
    this.cb = cb;
    this.arm = homePose(this.rng);
    this.target = randomTarget(this.rng, this.arm);
  }

  get canRunPolicy(): boolean {
    return (
      this.norm !== null &&
      this.weights !== null &&
      this.successfulDemos >= NORM_DEMOS &&
      this.train.loss < LOSS_START
    );
  }

  setWeights(w: Weights) {
    this.weights = w;
  }

  setTrainStats(s: TrainStats) {
    this.train = s;
  }

  /** Advance one 30 Hz control step. `t` is ms since the session started. */
  step(input: Input, t: number) {
    this.t = t;
    this.hand = input.active ? input.hand : null;
    if (this.phase === "reset") {
      this.stepReset();
    } else {
      this.stepRun(input);
    }
    this.record();
  }

  private stepReset() {
    this.resetCount += 1;
    const f = Math.min(1, this.resetCount / RESET_STEPS);
    const e = f * f * (3 - 2 * f);
    const a = this.resetFrom!;
    const b = this.resetTo!;
    this.arm = { q1: a.q1 + (b.q1 - a.q1) * e, q2: a.q2 + (b.q2 - a.q2) * e, dq1: 0, dq2: 0 };
    this.who = "reset";
    if (f >= 1) this.beginEpisode();
  }

  private beginEpisode() {
    this.phase = "run";
    this.arm = { ...this.resetTo! };
    this.steps = [];
    this.epId += 1;
    this.epStarted = false;
    this.epStepCount = 0;
    this.dwell = 0;
    this.tookOver = false;
    this.wasHuman = false;
    if (this.mode === "demo" && this.canRunPolicy) this.mode = "policy";
    this.epStart = this.mode;
    this.epT0 = this.t;
    if (this.mode === "policy") this.epStarted = true;
  }

  private stepRun(input: Input) {
    const human = input.active && input.hand !== null;
    const x = features(this.arm, this.target);
    let a: [number, number];

    if (human) {
      if (!this.epStarted) {
        this.epStarted = true;
        this.epT0 = this.t;
      }
      if (this.mode === "policy" && !this.wasHuman) {
        this.tookOver = true;
        if (this.weights) this.takeoverAges.push(this.t - this.weights.producedAt);
      }
      if (this.log.firstDemoAt === null) this.log.firstDemoAt = this.t;
      // Low-pass the pointer: mice and touch report in bursts, which would make
      // the recorded actions jumpy and hard to imitate.
      const h = input.hand!;
      const prev = this.wasHuman && this.smoothHand ? this.smoothHand : this.tip();
      this.smoothHand = { x: prev.x + HAND_SMOOTHING * (h.x - prev.x), y: prev.y + HAND_SMOOTHING * (h.y - prev.y) };
      a = followAction(this.arm, this.smoothHand);
      this.steps.push({ x, a, human: true });
      this.who = this.mode === "policy" ? "takeover" : "demo";
    } else if (this.mode === "policy" && this.weights && this.norm) {
      const q0 = performance.now();
      a = policyAction(this.weights.params, this.norm, x);
      this.queryMs = performance.now() - q0;
      this.lastAgeMs = this.t - this.weights.producedAt;
      this.steps.push({ x, a, human: false });
      this.who = "policy";
    } else {
      a = brakeAction(this.arm);
      this.who = null;
    }
    this.wasHuman = human;

    this.arm = stepArm(this.arm, a);
    if (this.epStarted) this.epStepCount += 1;

    this.dwell = isInside(this.arm, this.target) && this.epStarted ? this.dwell + 1 : 0;
    const limit = this.mode === "policy" ? EPISODE_STEPS : DEMO_STEPS;
    if (this.dwell >= SUCCESS_DWELL) this.endEpisode(true);
    else if (this.epStarted && this.epStepCount >= limit) this.endEpisode(false);
  }

  private endEpisode(success: boolean) {
    const rec: EpisodeRec = {
      id: this.epId,
      t0: this.epT0,
      t1: this.t,
      start: this.epStart,
      success,
      tookOver: this.tookOver,
    };
    this.log.episodes.push(rec);
    if (success && rec.start === "policy" && !rec.tookOver && this.log.firstAutoSuccessAt === null)
      this.log.firstAutoSuccessAt = this.t;

    const keep = hgDaggerFilter([{ success, steps: this.steps }]);
    if (success && rec.start === "demo") this.successfulDemos += 1;
    if (keep.length > 0) {
      if (this.norm) {
        const { X, Y } = packRows(keep);
        this.cb.onData?.(X, Y);
      } else {
        this.preNormBuffer.push(...keep);
        if (this.successfulDemos >= NORM_DEMOS) {
          this.norm = computeNorm(
            this.preNormBuffer.map((s) => s.x),
            this.preNormBuffer.map((s) => s.a),
          );
          this.cb.onNorm?.(this.norm);
          const { X, Y } = packRows(this.preNormBuffer);
          this.cb.onData?.(X, Y);
          this.preNormBuffer = [];
        }
      }
    }

    this.phase = "reset";
    this.resetCount = 0;
    this.resetFrom = { ...this.arm };
    this.resetTo = homePose(this.rng);
    this.target = randomTarget(this.rng, this.resetTo);
  }

  private record() {
    const t = Math.round(this.t);
    const r3 = (v: number) => Math.round(v * 1000) / 1000;
    const h = this.hand;
    this.log.frames.push(
      t,
      r3(this.arm.q1),
      r3(this.arm.q2),
      r3(this.target.x),
      r3(this.target.y),
      this.who ? WHO_CODE[this.who] : 0,
      h ? r3(h.x) : 99,
      h ? r3(h.y) : 99,
    );
    const segs = this.log.segments;
    const last = segs[segs.length - 1];
    if (this.who) {
      if (last && last.who === this.who && this.t - last.t1 <= DT * 1000 * 1.5 + 1) last.t1 = this.t;
      else segs.push({ who: this.who, t0: this.t, t1: this.t + DT * 1000 });
    }
    if (this.t - this.lastSnapAt >= 250) {
      this.lastSnapAt = this.t;
      this.log.snaps.push(this.snapshot());
    }
  }

  snapshot(): Snapshot {
    const ages = [...this.takeoverAges].sort((a, b) => a - b);
    return {
      t: Math.round(this.t),
      loss: Math.round(this.train.loss * 10000) / 10000,
      ups: Math.round(this.train.ups),
      eps: Math.round(this.train.examplesPerSec),
      ageMs: Math.round(this.lastAgeMs),
      version: this.weights?.version ?? 0,
      size: this.train.size,
      demos: this.successfulDemos,
      mode: this.mode,
      normFixed: this.norm !== null,
      queryMs: Math.round(this.queryMs * 1000) / 1000,
      takeoverAgeMs: ages.length ? Math.round(ages[Math.floor(ages.length / 2)]) : NaN,
    };
  }

  tip(): Vec {
    return forwardKinematics(this.arm.q1, this.arm.q2).tip;
  }
}

/** A toy model: logits over the next word of one sentence. No DOM. */
import { logSoftmax, lossGrad, softmax } from "./loss";

export const PROMPT = "Your table is";
export const WORDS = ["booked", "confirmed", "ready", "reserved", "set", "held", "waiting", "yours", "saved", "pending", "open", "gone"];
export const VOCAB = WORDS.length;
const START = [2.2, 1.9, 1.5, 1.3, 0.8, 0.5, 0.2, 0.1, -0.2, -0.6, -0.9, -1.4];
export const LEARNING_RATE = 0.15;

/** Small seeded generator so runs and tests repeat. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dot = (a: readonly number[], b: readonly number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
const center = (a: number[]) => {
  const mean = a.reduce((s, x) => s + x, 0) / a.length;
  return a.map((x) => x - mean);
};
const unit = (a: number[]) => {
  const n = Math.sqrt(dot(a, a));
  return a.map((x) => x / n);
};

/** A random direction on the logits, root-mean-square size 1. */
export function offsetDirection(seed: number): number[] {
  const r = rng(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());
  return unit(center(Array.from({ length: VOCAB }, gauss))).map((x) => x * Math.sqrt(VOCAB));
}

export type Settings = {
  distance: number;
  reward: number;
  /** null = the exact average over all words, with no sampling */
  answers: number | null;
  k: number;
  fix: boolean;
};

export const DEFAULTS: Settings = { distance: 0.4, reward: 1, answers: 64, k: VOCAB, fix: false };

export type Point = { step: number; moved: number; x: number; y: number; fix: boolean };
export type State = { theta: number[]; offset: number[]; seed: number; draw: () => number; history: Point[] };

export function init(seed = 7): State {
  return { theta: [...START], offset: offsetDirection(seed), seed, draw: rng(seed * 7919 + 1), history: [{ step: 0, moved: 0, x: 0, y: 0, fix: false }] };
}

export const startProbs = softmax(START);
export const samplerLogits = (theta: readonly number[], offset: readonly number[], distance: number) => theta.map((t, i) => t + distance * offset[i]);

/** Total variation distance: the share of probability that moved. */
export const moved = (p: readonly number[], q: readonly number[]) => p.reduce((s, x, i) => s + Math.abs(x - q[i]), 0) / 2;

/** Map position: along the sampler's offset (x) and one fixed direction at right angles (y). */
function project(theta: readonly number[], offset: readonly number[]): [number, number] {
  const delta = center(theta.map((t, i) => t - START[i]));
  const ex = unit([...offset]);
  const other = offsetDirection(12345);
  const along = dot(other, ex);
  const ey = unit(other.map((o, i) => o - along * ex[i]));
  return [dot(delta, ex), dot(delta, ey)];
}

/** The update direction (gradient ascent on reward) for one step. */
export function update(theta: readonly number[], offset: readonly number[], s: Settings, draw: () => number): number[] {
  const trainLogp = logSoftmax(theta);
  const sampLogp = logSoftmax(samplerLogits(theta, offset, s.distance));
  const q = sampLogp.map(Math.exp);
  const weights = new Array<number>(VOCAB).fill(0);
  if (s.answers === null) {
    q.forEach((qv, v) => (weights[v] = qv));
  } else {
    for (let n = 0; n < s.answers; n++) {
      let u = draw();
      let v = 0;
      while (v < VOCAB - 1 && u >= q[v]) u -= q[v++];
      weights[v] += 1 / s.answers;
    }
  }
  const total = new Array<number>(VOCAB).fill(0);
  weights.forEach((w, token) => {
    if (w === 0) return;
    const g = lossGrad({ trainLogp, sampLogp, token, advantage: s.reward, k: s.fix ? s.k : null });
    for (let v = 0; v < VOCAB; v++) total[v] -= w * g[v];
  });
  return total;
}

/** One training step. The sampler is rebuilt from the new trainer next time. */
export function step(state: State, s: Settings): State {
  const u = update(state.theta, state.offset, s, state.draw);
  const theta = state.theta.map((t, i) => t + LEARNING_RATE * u[i]);
  const [x, y] = project(theta, state.offset);
  const last = state.history[state.history.length - 1];
  const point = { step: last.step + 1, moved: moved(softmax(theta), startProbs), x, y, fix: s.fix };
  return { ...state, theta, history: [...state.history, point] };
}

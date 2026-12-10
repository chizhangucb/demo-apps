// Trainer used by the Web Worker (and directly by tests).
// Holds the aggregated dataset and runs minibatch updates on it.

import { ACTIONS, FEATURES, makeRng, type Rng } from "./arm";
import { forward, initParams, makeAdam, trainStep, type Adam } from "./mlp";

export interface Norm {
  xMean: number[];
  xStd: number[];
  yMean: number[];
  yStd: number[];
}

export const BATCH = 64;
export const LR = 2e-3;
/** Gaussian noise added to normalized inputs during training; keeps the tiny dataset from being memorized. */
export const INPUT_NOISE = 0.1;

export function computeNorm(X: number[][], Y: number[][]): Norm {
  const stats = (rows: number[][], dim: number) => {
    const mean = new Array(dim).fill(0);
    const std = new Array(dim).fill(0);
    for (const r of rows) for (let i = 0; i < dim; i++) mean[i] += r[i] / rows.length;
    for (const r of rows) for (let i = 0; i < dim; i++) std[i] += (r[i] - mean[i]) ** 2 / rows.length;
    return { mean, std: std.map((v) => Math.max(Math.sqrt(v), 1e-2)) };
  };
  const x = stats(X, FEATURES);
  const y = stats(Y, ACTIONS);
  return { xMean: x.mean, xStd: x.std, yMean: y.mean, yStd: y.std };
}

export function normalizeX(x: ArrayLike<number>, n: Norm): number[] {
  const out: number[] = [];
  for (let i = 0; i < FEATURES; i++) out.push((x[i] - n.xMean[i]) / n.xStd[i]);
  return out;
}

/** Run the policy: raw features in, raw action (joint velocity change) out. */
export function policyAction(params: Float32Array, norm: Norm, feats: number[]): [number, number] {
  const y = forward(params, normalizeX(feats, norm));
  return [y[0] * norm.yStd[0] + norm.yMean[0], y[1] * norm.yStd[1] + norm.yMean[1]];
}

export class Trainer {
  params: Float32Array;
  adam: Adam;
  norm: Norm | null = null;
  private X = new Float32Array(4096 * FEATURES);
  private Y = new Float32Array(4096 * ACTIONS);
  size = 0;
  updates = 0;
  lossEma = NaN;
  private rng: Rng;
  private bx = new Float32Array(BATCH * FEATURES);
  private by = new Float32Array(BATCH * ACTIONS);

  constructor(seed = 7) {
    this.rng = makeRng(seed);
    this.params = initParams(this.rng);
    this.adam = makeAdam(this.params.length);
  }

  setNorm(norm: Norm) {
    this.norm = norm;
  }

  /** Append raw (unnormalized) rows; they are normalized with the fixed norm. */
  addData(X: ArrayLike<number>, Y: ArrayLike<number>) {
    if (!this.norm) throw new Error("norm must be fixed before data is added");
    const n = X.length / FEATURES;
    while ((this.size + n) * FEATURES > this.X.length) {
      const nx = new Float32Array(this.X.length * 2);
      nx.set(this.X);
      this.X = nx;
      const ny = new Float32Array(this.Y.length * 2);
      ny.set(this.Y);
      this.Y = ny;
    }
    const nm = this.norm;
    for (let r = 0; r < n; r++) {
      for (let i = 0; i < FEATURES; i++)
        this.X[(this.size + r) * FEATURES + i] = (X[r * FEATURES + i] - nm.xMean[i]) / nm.xStd[i];
      for (let k = 0; k < ACTIONS; k++)
        this.Y[(this.size + r) * ACTIONS + k] = (Y[r * ACTIONS + k] - nm.yMean[k]) / nm.yStd[k];
    }
    this.size += n;
  }

  private gauss(): number {
    const u = Math.max(this.rng(), 1e-9);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * this.rng());
  }

  /** Run `n` minibatch updates. Returns the mean loss over them. */
  train(n: number): number {
    if (this.size === 0) return NaN;
    let total = 0;
    for (let s = 0; s < n; s++) {
      for (let b = 0; b < BATCH; b++) {
        const r = Math.floor(this.rng() * this.size);
        for (let i = 0; i < FEATURES; i++)
          this.bx[b * FEATURES + i] = this.X[r * FEATURES + i] + INPUT_NOISE * this.gauss();
        for (let k = 0; k < ACTIONS; k++) this.by[b * ACTIONS + k] = this.Y[r * ACTIONS + k];
      }
      const l = trainStep(this.params, this.adam, this.bx, this.by, BATCH, LR);
      total += l;
      this.lossEma = Number.isNaN(this.lossEma) ? l : this.lossEma * 0.98 + l * 0.02;
      this.updates += 1;
    }
    return total / n;
  }
}

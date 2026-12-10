// A hand-written MLP (in -> 64 tanh -> 64 tanh -> out) with Adam.
// Parameters live in one Float32Array so weights can be posted between threads cheaply.

import { ACTIONS, FEATURES, type Rng } from "./arm";

export const HIDDEN = 64;

export interface Shape {
  inp: number;
  hid: number;
  out: number;
}

export const SHAPE: Shape = { inp: FEATURES, hid: HIDDEN, out: ACTIONS };

export function paramCount({ inp, hid, out }: Shape): number {
  return inp * hid + hid + hid * hid + hid + hid * out + out;
}

interface Offsets {
  w1: number;
  b1: number;
  w2: number;
  b2: number;
  w3: number;
  b3: number;
}

function offsets({ inp, hid, out }: Shape): Offsets {
  const w1 = 0;
  const b1 = w1 + inp * hid;
  const w2 = b1 + hid;
  const b2 = w2 + hid * hid;
  const w3 = b2 + hid;
  const b3 = w3 + hid * out;
  return { w1, b1, w2, b2, w3, b3 };
}

export function initParams(rng: Rng, shape: Shape = SHAPE): Float32Array {
  const p = new Float32Array(paramCount(shape));
  const o = offsets(shape);
  const fill = (start: number, n: number, fanIn: number) => {
    const s = Math.sqrt(1 / fanIn);
    for (let i = 0; i < n; i++) p[start + i] = (rng() * 2 - 1) * s * 1.7;
  };
  fill(o.w1, shape.inp * shape.hid, shape.inp);
  fill(o.w2, shape.hid * shape.hid, shape.hid);
  fill(o.w3, shape.hid * shape.out, shape.hid);
  for (let i = 0; i < shape.hid * shape.out; i++) p[o.w3 + i] *= 0.1;
  return p;
}

/** Single forward pass. `x` is already normalized. */
export function forward(p: Float32Array, x: ArrayLike<number>, shape: Shape = SHAPE): number[] {
  const { inp, hid, out } = shape;
  const o = offsets(shape);
  const h1 = new Float32Array(hid);
  const h2 = new Float32Array(hid);
  for (let j = 0; j < hid; j++) {
    let s = p[o.b1 + j];
    for (let i = 0; i < inp; i++) s += p[o.w1 + i * hid + j] * x[i];
    h1[j] = Math.tanh(s);
  }
  for (let j = 0; j < hid; j++) {
    let s = p[o.b2 + j];
    for (let i = 0; i < hid; i++) s += p[o.w2 + i * hid + j] * h1[i];
    h2[j] = Math.tanh(s);
  }
  const y: number[] = [];
  for (let k = 0; k < out; k++) {
    let s = p[o.b3 + k];
    for (let i = 0; i < hid; i++) s += p[o.w3 + i * out + k] * h2[i];
    y.push(s);
  }
  return y;
}

export interface Adam {
  m: Float32Array;
  v: Float32Array;
  t: number;
}

export function makeAdam(n: number): Adam {
  return { m: new Float32Array(n), v: new Float32Array(n), t: 0 };
}

/**
 * One Adam step of mean squared error on a minibatch.
 * X is [batch * inp], Y is [batch * out], both normalized. Returns the batch loss.
 */
export function trainStep(
  p: Float32Array,
  adam: Adam,
  X: Float32Array,
  Y: Float32Array,
  batch: number,
  lr: number,
  shape: Shape = SHAPE,
): number {
  const { inp, hid, out } = shape;
  const o = offsets(shape);
  const g = new Float32Array(p.length);
  const h1 = new Float32Array(hid);
  const h2 = new Float32Array(hid);
  const d2 = new Float32Array(hid);
  const d1 = new Float32Array(hid);
  const dy = new Float32Array(out);
  let loss = 0;

  for (let b = 0; b < batch; b++) {
    const xo = b * inp;
    for (let j = 0; j < hid; j++) {
      let s = p[o.b1 + j];
      for (let i = 0; i < inp; i++) s += p[o.w1 + i * hid + j] * X[xo + i];
      h1[j] = Math.tanh(s);
    }
    for (let j = 0; j < hid; j++) {
      let s = p[o.b2 + j];
      for (let i = 0; i < hid; i++) s += p[o.w2 + i * hid + j] * h1[i];
      h2[j] = Math.tanh(s);
    }
    for (let k = 0; k < out; k++) {
      let s = p[o.b3 + k];
      for (let i = 0; i < hid; i++) s += p[o.w3 + i * out + k] * h2[i];
      const e = s - Y[b * out + k];
      loss += e * e;
      dy[k] = (2 * e) / (batch * out);
    }
    // layer 3
    for (let k = 0; k < out; k++) g[o.b3 + k] += dy[k];
    for (let i = 0; i < hid; i++) {
      let s = 0;
      for (let k = 0; k < out; k++) {
        g[o.w3 + i * out + k] += h2[i] * dy[k];
        s += p[o.w3 + i * out + k] * dy[k];
      }
      d2[i] = s * (1 - h2[i] * h2[i]);
    }
    // layer 2
    for (let j = 0; j < hid; j++) g[o.b2 + j] += d2[j];
    for (let i = 0; i < hid; i++) {
      let s = 0;
      const row = o.w2 + i * hid;
      for (let j = 0; j < hid; j++) {
        g[row + j] += h1[i] * d2[j];
        s += p[row + j] * d2[j];
      }
      d1[i] = s * (1 - h1[i] * h1[i]);
    }
    // layer 1
    for (let j = 0; j < hid; j++) g[o.b1 + j] += d1[j];
    for (let i = 0; i < inp; i++) {
      const xi = X[xo + i];
      const row = o.w1 + i * hid;
      for (let j = 0; j < hid; j++) g[row + j] += xi * d1[j];
    }
  }

  adam.t += 1;
  const b1 = 0.9;
  const b2 = 0.999;
  const c1 = 1 - Math.pow(b1, adam.t);
  const c2 = 1 - Math.pow(b2, adam.t);
  for (let i = 0; i < p.length; i++) {
    const gi = g[i];
    adam.m[i] = b1 * adam.m[i] + (1 - b1) * gi;
    adam.v[i] = b2 * adam.v[i] + (1 - b2) * gi * gi;
    p[i] -= (lr * (adam.m[i] / c1)) / (Math.sqrt(adam.v[i] / c2) + 1e-8);
  }
  return loss / (batch * out);
}

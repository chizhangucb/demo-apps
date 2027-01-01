/**
 * Score centering loss for one prefix, rewritten in TypeScript from the reference
 * in https://github.com/martin-marek/score-centering (README and losses.py),
 * paper https://arxiv.org/abs/2609.20807 (Eq. 6). The gradient is written by hand.
 *
 * MIT License
 *
 * Copyright (c) 2026 Martin Marek
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

export const EPS = 1e-6;

export function logSoftmax(logits: readonly number[]): number[] {
  const max = Math.max(...logits);
  const total = Math.log(logits.reduce((s, x) => s + Math.exp(x - max), 0));
  return logits.map((x) => x - max - total);
}

export const softmax = (logits: readonly number[]) => logSoftmax(logits).map(Math.exp);

/** The k most likely words under the sampler: what a rollout would log. */
export function topK(sampLogp: readonly number[], k: number): number[] {
  return sampLogp
    .map((_, i) => i)
    .sort((a, b) => sampLogp[b] - sampLogp[a] || a - b)
    .slice(0, k);
}

/**
 * q_v - rho * p_v on the sampler's top-k words, 0 elsewhere. rho rescales the
 * trainer's tail so it has the sampler's tail mass.
 */
export function headResidual(trainLogp: readonly number[], sampLogp: readonly number[], head: readonly number[]): number[] {
  let pSum = 0;
  let qSum = 0;
  for (const v of head) {
    pSum += Math.exp(trainLogp[v]);
    qSum += Math.exp(sampLogp[v]);
  }
  const rho = Math.max(1 - qSum, EPS) / Math.max(1 - pSum, EPS);
  const out = trainLogp.map(() => 0);
  for (const v of head) out[v] = Math.exp(sampLogp[v]) - rho * Math.exp(trainLogp[v]);
  return out;
}

export type Sample = { trainLogp: number[]; sampLogp: number[]; token: number; advantage: number; k: number | null };

/** The loss value. `k: null` means no centering (plain policy gradient). */
export function loss({ trainLogp, sampLogp, token, advantage, k }: Sample): number {
  let correction = 0;
  if (k !== null) {
    const residual = headResidual(trainLogp, sampLogp, topK(sampLogp, k));
    correction = residual.reduce((s, r, v) => s + r * trainLogp[v], 0);
  }
  return -advantage * (trainLogp[token] - correction);
}

/** Gradient of `loss` with respect to the trainer's logits (residual held constant). */
export function lossGrad({ trainLogp, sampLogp, token, advantage, k }: Sample): number[] {
  const p = trainLogp.map(Math.exp);
  const grad = p.map((pv, v) => (v === token ? 1 : 0) - pv);
  if (k !== null) {
    const residual = headResidual(trainLogp, sampLogp, topK(sampLogp, k));
    const sum = residual.reduce((s, r) => s + r, 0);
    for (let v = 0; v < grad.length; v++) grad[v] -= residual[v] - sum * p[v];
  }
  return grad.map((g) => -advantage * g);
}

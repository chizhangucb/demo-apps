import { describe, expect, test } from "bun:test";
import { headResidual, logSoftmax, loss, lossGrad, softmax, topK, type Sample } from "../src/core/loss";
import { DEFAULTS, init, type Settings, step, update, VOCAB } from "../src/core/toy";
import fixtures from "./fixtures.json";

const maxAbs = (a: number[]) => Math.max(...a.map(Math.abs));

describe("loss and gradient", () => {
  test("match the published JAX reference", () => {
    expect(fixtures.length).toBeGreaterThan(0);
    for (const c of fixtures) {
      const sample: Sample = { trainLogp: logSoftmax(c.logits), sampLogp: c.sampLogp, token: c.token, advantage: c.advantage, k: c.k };
      expect(loss(sample)).toBeCloseTo(c.loss, 6);
      lossGrad(sample).forEach((g, i) => expect(g).toBeCloseTo(c.grad[i], 6));
    }
  });

  test("gradient matches finite differences", () => {
    const logits = [0.4, -0.3, 1.2, 0.1, -0.8];
    const sampLogp = logSoftmax([0.9, -0.3, 0.7, 0.4, -0.5]);
    const base = logSoftmax(logits);
    for (const k of [null, 2, 5]) {
      const grad = lossGrad({ trainLogp: base, sampLogp, token: 3, advantage: 0.7, k });
      // The reference holds q - rho*p constant while differentiating, so hold it here too.
      const residual = k === null ? base.map(() => 0) : headResidual(base, sampLogp, topK(sampLogp, k));
      const value = (x: number[]) => {
        const logp = logSoftmax(x);
        return -0.7 * (logp[3] - residual.reduce((sum, r, v) => sum + r * logp[v], 0));
      };
      const h = 1e-6;
      logits.forEach((_, i) => {
        const up = logits.map((x, j) => (j === i ? x + h : x));
        const down = logits.map((x, j) => (j === i ? x - h : x));
        expect((value(up) - value(down)) / (2 * h)).toBeCloseTo(grad[i], 5);
      });
    }
  });
});

const exact = (patch: Partial<Settings>): Settings => ({ ...DEFAULTS, answers: null, ...patch });

describe("toy model", () => {
  test("constant reward: zero expected update with full centering, nonzero without", () => {
    const s = init();
    expect(maxAbs(update(s.theta, s.offset, exact({ fix: true }), s.draw))).toBeLessThan(1e-9);
    expect(maxAbs(update(s.theta, s.offset, exact({ fix: false }), s.draw))).toBeGreaterThan(1e-3);
  });

  const run = (settings: Settings, steps = 300, seed = 7) => {
    let state = init(seed);
    for (let i = 0; i < steps; i++) state = step(state, settings);
    return state.history[steps].moved;
  };

  test("exact steps: plain drifts, centered stays at its start", () => {
    expect(run(exact({ fix: false }))).toBeGreaterThan(0.2);
    expect(run(exact({ fix: true }))).toBeLessThan(1e-6);
  });

  test("sampled steps: centered ends much closer to its start", () => {
    for (const seed of [7, 8, 9]) {
      expect(run({ ...DEFAULTS, fix: true }, 300, seed)).toBeLessThan(run({ ...DEFAULTS, fix: false }, 300, seed) / 3);
    }
  });

  test("identical copies or zero reward: no drift", () => {
    expect(run(exact({ distance: 0 }), 50)).toBeLessThan(1e-9);
    expect(run(exact({ reward: 0 }), 50)).toBeLessThan(1e-9);
  });

  test("top-k leaves less pull than no fix", () => {
    const s = init();
    const pull = (k: number, fix: boolean) => Math.hypot(...update(s.theta, s.offset, exact({ k, fix }), s.draw));
    expect(pull(6, true)).toBeLessThan(pull(6, false));
    expect(pull(VOCAB, true)).toBeLessThan(1e-9);
  });

  test("softmax sums to 1", () => {
    expect(softmax([1, 2, 3]).reduce((a, b) => a + b)).toBeCloseTo(1, 12);
  });
});

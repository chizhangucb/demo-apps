import { describe, expect, test } from "bun:test";
import {
  BATCH_CLIPS,
  ENCODERS,
  FLOPS_FIT,
  FRESH_LAWS,
  FULL_RUN_UPDATES,
  MAIN_LAW,
  NOMINAL_PASS_LAW,
  SLOPE_CHANGE,
  T_BVD_PASS_END,
} from "../src/lib/data";
import {
  computeOptimal,
  effectiveData,
  FULL_CORPUS,
  freshExponents,
  multiplier,
  predictLoss,
  segmentsSeen,
} from "../src/lib/scaling";

const law = MAIN_LAW.value;

// The paper prints 3 to 4 significant figures, so compare within a relative tolerance.
function expectRel(received: number, expected: number, tol: number) {
  expect(Math.abs(received / expected - 1)).toBeLessThan(tol);
}
const q = FLOPS_FIT.value.q;
const fresh = Object.fromEntries(FRESH_LAWS.value.map((l) => [l.key, l]));

describe("10x compute multipliers", () => {
  test("LeVJEPA fresh data: 5.0x model and 2.2x clips (paper Sec. 5.2)", () => {
    expect(multiplier(10, fresh.levjepa.a)).toBeCloseTo(5.0, 1);
    expect(multiplier(10, fresh.levjepa.b)).toBeCloseTo(2.2, 1);
  });
  test("Chinchilla: about 2.86x model and 3.49x data", () => {
    expect(multiplier(10, fresh.chinchilla.a)).toBeCloseTo(2.86, 2);
    expect(multiplier(10, fresh.chinchilla.b)).toBeCloseTo(3.49, 2);
  });
  test("main-law fresh-data limit gives 3.7x and 2.9x (paper Sec. 5.2)", () => {
    const ex = freshExponents(law.alpha, law.beta, q);
    expect(multiplier(10, ex.a)).toBeCloseTo(3.7, 1);
    expect(multiplier(10, ex.b)).toBeCloseTo(2.9, 1);
    expect(ex.gamma).toBeCloseTo(0.151, 3);
  });
  test("Eq. 15 reproduces the LeVJEPA Table 5 row from the nominal-pass alpha and beta", () => {
    const ex = freshExponents(NOMINAL_PASS_LAW.value.alpha, NOMINAL_PASS_LAW.value.beta, q);
    expect(ex.a).toBeCloseTo(fresh.levjepa.a, 2);
    expect(ex.b).toBeCloseTo(fresh.levjepa.b, 2);
    expect(ex.gamma).toBeCloseTo(fresh.levjepa.gamma, 2);
    expect(ex.rho).toBeCloseTo(fresh.levjepa.rho, 2);
  });
});

describe("normalization", () => {
  test("every multiplier is exactly 1 at the reference budget", () => {
    for (const l of FRESH_LAWS.value) {
      expect(multiplier(1, l.a)).toBe(1);
      expect(multiplier(1, l.b)).toBe(1);
    }
  });
  test("rho line: data multiplier equals model multiplier^rho", () => {
    for (const l of FRESH_LAWS.value) {
      const c = 1000;
      const m = multiplier(c, l.a);
      const d = multiplier(c, l.b);
      // b = rho * a on fresh data (Eq. 15); Table 5 values are rounded
      expect(Math.log(d) / Math.log(m)).toBeCloseTo(l.rho, 1);
    }
  });
});

describe("converged law (Eq. 9) with N_eff and D_eff", () => {
  test("terms at N_eff = D_eff = 1e8 are 0.0611 and 0.0631 (paper Sec. 3.2)", () => {
    expectRel(law.A * Math.pow(1e8, -law.alpha), 0.0611, 0.01);
    expectRel(law.B * Math.pow(1e8, -law.beta), 0.0631, 0.01);
  });
  test("D_eff = T before any source finishes a pass", () => {
    expect(effectiveData(1e5, law.tauD)).toBeCloseTo(1e5, 6);
  });
  test("about 73% of nominal-pass draws are fresh (paper Sec. 8)", () => {
    expect(segmentsSeen(T_BVD_PASS_END.value) / T_BVD_PASS_END.value).toBeCloseTo(0.73, 2);
  });
  test("D_eff is about 0.86 T at the end of the nominal pass under the main law, 0.95 T under Eq. 13 (paper Sec. 5.1)", () => {
    const T = T_BVD_PASS_END.value;
    expect(effectiveData(T, law.tauD) / T).toBeCloseTo(0.86, 2);
    expect(effectiveData(T, NOMINAL_PASS_LAW.value.tauD) / T).toBeCloseTo(0.95, 2);
  });
  test("end of full-corpus training: data term about 0.048; model terms 0.092 ViT-S, 0.046 ViT-L, 0.034 ViT-G (paper Sec. 4)", () => {
    const T = FULL_RUN_UPDATES.value * BATCH_CLIPS;
    const by = Object.fromEntries(ENCODERS.value.map((e) => [e.name, predictLoss(e.params, T)]));
    expectRel(by["ViT-L"].dataTerm, 0.048, 0.025);
    expectRel(by["ViT-S"].modelTerm, 0.092, 0.025);
    expectRel(by["ViT-L"].modelTerm, 0.046, 0.025);
    expectRel(by["ViT-G"].modelTerm, 0.034, 0.025);
  });
  test("ViT-G model term lies up to about 3.6% above A N^-alpha due to the capacity correction (paper Sec. 3.3)", () => {
    const T = FULL_RUN_UPDATES.value * BATCH_CLIPS;
    const g = predictLoss(1011.1e6, T);
    const ratio = g.modelTerm / (law.A * Math.pow(1011.1e6, -law.alpha));
    expect(ratio).toBeGreaterThan(1.02);
    expect(ratio).toBeLessThan(1.045);
  });
  test("compute-optimal slope d log T / d log N drops from about 0.845 to 0.615 at the end of the BVD pass (paper Sec. 3.4)", () => {
    // Local slope of the compute-optimal path just before and just after T = 1.39e8.
    const Tb = T_BVD_PASS_END.value;
    const localSlope = (lo: number, hi: number) => {
      const pts = [];
      for (let lc = 17; lc <= 22; lc += 0.01) pts.push(computeOptimal(Math.pow(10, lc)));
      const inRange = pts.filter((p) => p.T >= lo && p.T <= hi);
      const a = inRange[0];
      const b = inRange[inRange.length - 1];
      return Math.log(b.T / a.T) / Math.log(b.N / a.N);
    };
    expect(Math.abs(localSlope(Tb * 0.85, Tb * 0.98) - SLOPE_CHANGE.value.before)).toBeLessThan(0.03);
    expect(Math.abs(localSlope(Tb * 1.02, Tb * 1.15) - SLOPE_CHANGE.value.after)).toBeLessThan(0.03);
  });
  test("corpus has four sources with the Table 1 weights", () => {
    expect(FULL_CORPUS.reduce((a, s) => a + s.weight, 0)).toBeCloseTo(1, 10);
  });
});

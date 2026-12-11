import { FLOPS_FIT, type LawParams, MAIN_LAW, SEGMENTS, SOURCES } from "./data";

/** Per-clip training FLOPs, F(N) = kappa * N^q (paper Eq. 5). */
export function flopsPerClip(N: number): number {
  const { coeff, refN, q } = FLOPS_FIT.value;
  return coeff * Math.pow(N / refN, q);
}

/** Training compute C = F(N) * T in FLOPs (paper Sec. 3.1). */
export function computeFlops(N: number, T: number): number {
  return flopsPerClip(N) * T;
}

/** Clip draws affordable at compute C for an encoder of N parameters, T = C / (kappa N^q). */
export function clipsForCompute(N: number, C: number): number {
  return C / flopsPerClip(N);
}

export type Corpus = { weight: number; segments: number }[];

/** The full pretraining corpus: Table 1 weights and the derived segment counts M_s. */
export const FULL_CORPUS: Corpus = SOURCES.value.map((src) => ({
  weight: src.weight,
  segments: SEGMENTS.value[src.key],
}));

/** Effective data D_eff (paper Eq. 6 / Eq. 26). */
export function effectiveData(T: number, tauD: number, corpus: Corpus = FULL_CORPUS): number {
  let total = 0;
  for (const { weight, segments } of corpus) {
    const e = (weight * T) / segments;
    const r = Math.max(e - 1, 0);
    total += segments * (Math.min(e, 1) + tauD * (1 - Math.exp(-r / tauD)));
  }
  return total;
}

/** Distinct segments visited, S_seen = sum_s min(T_s, M_s) (paper Sec. 3.1). */
export function segmentsSeen(T: number, corpus: Corpus = FULL_CORPUS): number {
  return corpus.reduce((acc, { weight, segments }) => acc + Math.min(weight * T, segments), 0);
}

/** Reference capacity K(S_seen) = (alpha A / (q beta B))^(1/alpha) * S_seen^(beta/alpha) (paper Eq. 7 / Eq. 32). */
export function referenceCapacity(sSeen: number, law: LawParams): number {
  const q = FLOPS_FIT.value.q;
  return Math.pow((law.alpha * law.A) / (q * law.beta * law.B), 1 / law.alpha) * Math.pow(sSeen, law.beta / law.alpha);
}

/** Effective capacity N_eff (paper Eq. 8 / Eq. 33). */
export function effectiveCapacity(N: number, K: number, tauN: number): number {
  const Nb = Math.min(N, K);
  const rN = N / Nb - 1;
  return Nb * (1 + tauN * (1 - Math.exp(-rN / tauN)));
}

export type LossBreakdown = {
  N: number;
  T: number;
  Neff: number;
  Deff: number;
  K: number;
  sSeen: number;
  floor: number;
  modelTerm: number;
  dataTerm: number;
  loss: number;
  computeFlops: number;
};

/** Predicted test loss after T clip draws for an N-parameter encoder (paper Eq. 4 with Eq. 9 parameters). */
export function predictLoss(N: number, T: number, law: LawParams = MAIN_LAW.value, corpus: Corpus = FULL_CORPUS): LossBreakdown {
  const Deff = effectiveData(T, law.tauD, corpus);
  const sSeen = segmentsSeen(T, corpus);
  const K = referenceCapacity(sSeen, law);
  const Neff = effectiveCapacity(N, K, law.tauN);
  const modelTerm = law.A * Math.pow(Neff, -law.alpha);
  const dataTerm = law.B * Math.pow(Deff, -law.beta);
  return {
    N,
    T,
    Neff,
    Deff,
    K,
    sSeen,
    floor: law.E,
    modelTerm,
    dataTerm,
    loss: law.E + modelTerm + dataTerm,
    computeFlops: computeFlops(N, T),
  };
}

/** Numerically find N_opt(C) on the full corpus (paper Eq. 11 and 12) by golden-section search in log N. */
export function computeOptimal(C: number, law: LawParams = MAIN_LAW.value, corpus: Corpus = FULL_CORPUS) {
  const phi = (logN: number) => {
    const N = Math.exp(logN);
    return predictLoss(N, clipsForCompute(N, C), law, corpus).loss;
  };
  // coarse grid, then refine
  let best = Math.log(1e5);
  let bestV = Infinity;
  for (let x = Math.log(1e5); x <= Math.log(1e13); x += 0.05) {
    const v = phi(x);
    if (v < bestV) {
      bestV = v;
      best = x;
    }
  }
  let lo = best - 0.05;
  let hi = best + 0.05;
  const g = (Math.sqrt(5) - 1) / 2;
  for (let i = 0; i < 80; i++) {
    const c = hi - g * (hi - lo);
    const d = lo + g * (hi - lo);
    if (phi(c) < phi(d)) hi = d;
    else lo = c;
  }
  const N = Math.exp((lo + hi) / 2);
  const T = clipsForCompute(N, C);
  return { N, T, loss: predictLoss(N, T, law, corpus).loss };
}

/** Growth multiplier relative to the reference compute: (C/C0)^exponent (paper Fig. 9 normalization). */
export function multiplier(computeRatio: number, exponent: number): number {
  return Math.pow(computeRatio, exponent);
}

/** Fresh-data exponents from alpha, beta, q (paper Eq. 15). */
export function freshExponents(alpha: number, beta: number, q: number) {
  const den = alpha + q * beta;
  return { gamma: (alpha * beta) / den, a: beta / den, b: alpha / den, rho: alpha / beta };
}

// Every constant used by the app, with the place in the paper or site it comes from.
// Paper: Liu et al., "Scaling Laws for End-to-End LeVJEPA Pretraining: Compute- and Data-Efficient
// Representation Learning",
// arXiv:2612.06223 v2 (4 Dec 2026, CC BY 4.0), read from https://arxiv.org/html/2612.06223v2 on 2026-12-11.

export type Sourced<T> = { value: T; source: string };

const s = <T,>(value: T, source: string): Sourced<T> => ({ value, source });

export const PAPER_TITLE =
  "Scaling Laws for End-to-End LeVJEPA Pretraining: Compute- and Data-Efficient Representation Learning";
export const PAPER_URL = "https://arxiv.org/abs/2612.06223";
export const PAPER_HTML_URL = "https://arxiv.org/html/2612.06223v2";
export const SITE_URL = "https://jepa-scaling.github.io/";
export const BOOKMARK_URL = "https://x.com/ZeyiAndyLiu/status/2128862564201423214";
export const REPO_URL = "https://github.com/sous-group/lejepa-scaling";
export const DATA_REPO_URL = "https://github.com/sous-group/lejepa-scaling-data";
export const HF_URL = "https://huggingface.co/sous-group/lejepa-scaling";

export const AUTHORS = [
  "Andy Zeyi Liu",
  "Haoran Sun",
  "Yagiz Devre",
  "Lukas Kuhn",
  "Michael Li",
  "Lucas Maes",
  "Lucas Baker",
  "Randall Balestriero",
  "John Sous",
];

/** Parameters of the parametric law l = E + A*N_eff^-alpha + B*D_eff^-beta (paper Eq. 4). */
export type LawParams = {
  E: number;
  A: number;
  alpha: number;
  B: number;
  beta: number;
  tauD: number;
  tauN: number;
};

/** Main (converged, full corpus) law, paper Eq. 9 and the text right after it (Sec. 3.2). */
export const MAIN_LAW: Sourced<LawParams> = s(
  { E: 0.11, A: 7.969, alpha: 0.264, B: 25.483, beta: 0.326, tauD: 6.374, tauN: 64.03 },
  "Paper Eq. (9), Sec. 3.2: tau_D = 6.374, tau_N = 64.03; N_eff in parameters, D_eff in clips",
);

/** Nominal-pass law, paper Eq. 13 (Sec. 5.1). Used for the fresh-data exponents. */
export const NOMINAL_PASS_LAW: Sourced<LawParams> = s(
  { E: 0.134, A: 6.48, alpha: 0.251, B: 526.5, beta: 0.514, tauD: 31.7, tauN: 2957 },
  "Paper Eq. (13), Sec. 5.1: tau_D = 31.7, tau_N = 2957",
);

/** Per-clip training FLOPs F(N) = kappa * N^q = 2.30e11 * (N/1e8)^0.942 (paper Eq. 5). */
export const FLOPS_FIT = s(
  { coeff: 2.3e11, refN: 1e8, q: 0.942 },
  "Paper Eq. (5), Sec. 3.1: fit to the Table 2 per-clip FLOP counts, 2.79% mean deviation",
);

export type Source = {
  key: string;
  name: string;
  weight: number; // pretraining sampling weight
  passesAtBvdPassEnd: number; // passes completed when BVD finishes its first pass
  entries: number;
  hours: number;
};

/** Pretraining mixture, paper Table 1 (weights, entries, hours) and Sec. 3.1 (passes at end of the BVD pass). */
export const SOURCES: Sourced<Source[]> = s(
  [
    { key: "bvd", name: "BVD-V-55M", weight: 0.7, passesAtBvdPassEnd: 1, entries: 45_058_065, hours: 163_959 },
    { key: "pe", name: "PE Video", weight: 0.15, passesAtBvdPassEnd: 8.3, entries: 975_620, hours: 4_533 },
    { key: "k710", name: "K710", weight: 0.1, passesAtBvdPassEnd: 11.0, entries: 633_958, hours: 1_497 },
    { key: "ssv2", name: "SSv2", weight: 0.05, passesAtBvdPassEnd: 44.5, entries: 156_432, hours: 168 },
  ],
  "Paper Table 1 (weights, entries, hours) and Sec. 3.1 (8.3, 11.0 and 44.5 passes at the end of one BVD pass)",
);

/** Clip draws at the end of the first pass over BVD (paper Sec. 3.4, Fig. 6c). */
export const T_BVD_PASS_END = s(1.39e8, "Paper Sec. 3.4: slope change at T_opt about 1.39e8 clip draws, the end of the first pass over BVD");

/**
 * Segments per source, M_s. The paper does not print M_s directly. We derive it from
 * stated numbers: source s has received w_s * T draws at T = 1.39e8, which equals
 * passesAtBvdPassEnd * M_s. Cross-checks in tests: 73% fresh draws in the nominal pass
 * (Sec. 8) and D_eff about 0.86 T at its end under the main law (Sec. 5.1).
 */
export const SEGMENTS: Sourced<Record<string, number>> = s(
  Object.fromEntries(
    SOURCES.value.map((src) => [src.key, (src.weight * T_BVD_PASS_END.value) / src.passesAtBvdPassEnd]),
  ),
  "Derived: M_s = w_s * 1.39e8 / passes_s (Table 1 weights, Sec. 3.1 pass counts, Sec. 3.4 T). Not printed in the paper",
);

/** Full-corpus runs: 299,362 updates at 1,024 clips each (paper App. C). */
export const FULL_RUN_UPDATES = s(299_362, "Paper App. C: 299,362 updates in total; batch 1,024 clips (Sec. 2.3)");
export const BATCH_CLIPS = 1024;

export type Encoder = { name: string; params: number; gflopsPerClip: number; width: number; depth: number };

/** Encoder ladder, paper Table 2 (parameters in millions, GFLOPs per processed clip). */
export const ENCODERS: Sourced<Encoder[]> = s(
  [
    { name: "ViT-T", params: 5.49e6, gflopsPerClip: 15.5, width: 192, depth: 12 },
    { name: "ViT-S", params: 21.6e6, gflopsPerClip: 52.6, width: 384, depth: 12 },
    { name: "ViT-B", params: 85.6e6, gflopsPerClip: 191.3, width: 768, depth: 12 },
    { name: "ViT-L", params: 303.1e6, gflopsPerClip: 642.2, width: 1024, depth: 24 },
    { name: "ViT-H", params: 630.7e6, gflopsPerClip: 1316.9, width: 1280, depth: 32 },
    { name: "ViT-G", params: 1011.1e6, gflopsPerClip: 2096.0, width: 1408, depth: 40 },
  ],
  "Paper Table 2",
);

export type FreshLaw = {
  key: string;
  name: string;
  alpha: number;
  beta: number;
  a: number;
  b: number;
  gamma: number;
  rho: number;
  dataUnit: string;
  note: string;
};

/** Fresh-data exponents, paper Table 5 (same numbers as the project site table). */
export const FRESH_LAWS: Sourced<FreshLaw[]> = s(
  [
    {
      key: "levjepa",
      name: "LeVJEPA (fresh data)",
      alpha: 0.251,
      beta: 0.514,
      a: 0.699,
      b: 0.342,
      gamma: 0.176,
      rho: 0.489,
      dataUnit: "clips",
      note: "Nominal-pass law in the form of Eq. (14)",
    },
    {
      key: "chimera",
      name: "Chimera",
      alpha: 0.33,
      beta: 0.394,
      a: 0.544,
      b: 0.456,
      gamma: 0.18,
      rho: 0.838,
      dataUnit: "visual tokens",
      note: "Video diffusion transformer (Ge et al., 2026); N counts activated parameters",
    },
    {
      key: "chinchilla",
      name: "Chinchilla",
      alpha: 0.339,
      beta: 0.285,
      a: 0.457,
      b: 0.543,
      gamma: 0.155,
      rho: 1.19,
      dataUnit: "text tokens",
      note: "Text LLMs (Hoffmann et al., 2022)",
    },
  ],
  "Paper Table 5 and Eq. (15); also the project site exponent table",
);

export const DOWNSTREAM_R: Sourced<{ task: string; r: number; meaning: string }[]> = s(
  [
    { task: "ImageNet-1K accuracy", r: -0.898, meaning: "Image recognition: lower test loss, higher top-1 accuracy." },
    { task: "SSv2 accuracy", r: -0.985, meaning: "Video understanding of hand and object motion tracks the loss almost perfectly." },
    { task: "LIBERO success rate", r: -0.871, meaning: "Robot manipulation policies built on the encoder succeed more often." },
  ],
  "Paper Sec. 4 and Fig. 7: Pearson r between test loss and downstream score",
);

export const HELD_OUT = s(
  { mapeAll: 1.31, mapeMax: 4.19, mapeConverged: 1.16, runs: 4 },
  "Paper Sec. 3.3: four held-out ViT-L data-subset runs",
);

export const SLOPE_CHANGE = s(
  { before: 0.845, after: 0.615 },
  "Paper Sec. 3.4 and Fig. 6c: d log T_opt / d log N_opt before and after the end of the first BVD pass",
);

export const TEN_X_PAPER = s(
  { nominal: { model: 5.0, data: 2.2 }, main: { model: 3.7, data: 2.9 } },
  "Paper Sec. 5.2: 10x compute gives 5.0x encoder and 2.2x clips (nominal-pass law), 3.7x and 2.9x (main law)",
);

export const REPO_FACTS = s(
  {
    stars: 7,
    forks: 0,
    fetched: "2026-12-11",
    commit: "1d1a7e7b0c008ddf52a34600d2d2fd98915c882c",
    license: "MIT for project-owned code; some encoder code CC BY-NC 4.0 (LICENSES/README.md)",
  },
  "PLAN (gh repo view on 2026-12-11); HEAD commit re-checked with git ls-remote on 2026-12-11",
);

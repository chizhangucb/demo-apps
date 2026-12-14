// Every number in the app lives here, each with its source.
// Paper: arXiv:2612.13193 v1 (8 Dec 2026), HTML checked 2026-12-14.
// Project site: robota-ai.github.io/robota-rsi (index, blog, tools), checked 2026-12-14.
// Nothing here is copied from the source repo; numbers and short attributed facts only.

export type Source = { label: string; href: string };

export const PAPER = "https://arxiv.org/abs/2612.13193";
export const PAPER_HTML = "https://arxiv.org/html/2612.13193v1";
export const SITE = "https://robota-ai.github.io/robota-rsi/";
export const BLOG = "https://robota-ai.github.io/robota-rsi/blog.html";
export const TOOLS = "https://robota-ai.github.io/robota-rsi/tools.html";
export const REPO = "https://github.com/robota-ai/robota-rsi";
export const BOOKMARK = "https://x.com/yunongliu1/status/2130680115957047485";

export const src = {
  t1: { label: "Paper Table 1", href: `${PAPER_HTML}#S4` },
  t2: { label: "Paper Table 2", href: `${PAPER_HTML}#S4` },
  t3: { label: "Paper Table 3", href: `${PAPER_HTML}#S4` },
  t4: { label: "Paper Table 4", href: `${PAPER_HTML}#S4` },
  t5: { label: "Paper Table 5", href: `${PAPER_HTML}#S4` },
  s41: { label: "Paper Sec. 4.1", href: `${PAPER_HTML}#S4` },
  s42: { label: "Paper Sec. 4.2", href: `${PAPER_HTML}#S4` },
  s45: { label: "Paper Sec. 4.5", href: `${PAPER_HTML}#S4` },
  s44: { label: "Paper Sec. 4.4", href: `${PAPER_HTML}#S4` },
  s2: { label: "Paper Sec. 2.3, Fig. 5", href: `${PAPER_HTML}#S2` },
  fig9: { label: "Paper Fig. 9 (intermediate points read from the project blog chart)", href: BLOG },
  tools: { label: "Project site, tools page", href: TOOLS },
  blog: { label: "Project blog", href: BLOG },
} satisfies Record<string, Source>;

// RoboDojo: 34 configurations (27 tasks plus 7 randomized variants), 10 episodes each.
export const ROBODOJO = { configurations: 34, tasks: 27, variants: 7, episodesPerConfig: 10, episodes: 340 } as const;

export type Setting = "none" | "pre" | "harness";
export const SETTING_LABEL: Record<Setting, string> = {
  none: "Without harness",
  pre: "Harness Pre-training",
  harness: "Robota-Harness",
};

export type Result = { success: number; score?: number; count?: number; source: Source };

export type ModelId = "opus" | "astra" | "pear" | "kimi";
export type ModelRow = {
  id: ModelId;
  name: string;
  note: string;
  results: Partial<Record<Setting, Result>>;
};

export const MODELS: ModelRow[] = [
  {
    id: "opus",
    name: "Opus 5.5",
    note: "The harness was learned with this model. Weights never change.",
    results: {
      none: { success: 9.1, score: 0.117, count: 31, source: src.t1 },
      pre: { success: 38.5, score: 0.485, count: 131, source: src.t2 },
      harness: { success: 49.4, score: 0.549, count: 168, source: src.t2 },
    },
  },
  {
    id: "astra",
    name: "GPT-6.2 Astra",
    note: "Uses the Opus-built harnesses unchanged, no Astra-specific RSI.",
    results: {
      none: { success: 40.0, score: 0.474, source: src.t4 },
      pre: { success: 48.5, score: 0.563, source: src.t4 },
      harness: { success: 65.3, score: 0.717, source: src.t4 },
    },
  },
  {
    id: "pear",
    name: "PEAR (Qwen3.8-27B)",
    note: "Open robot-trained model; uses the Opus-built harnesses unchanged.",
    results: {
      none: { success: 2.1, score: 0.03, count: 7, source: src.t4 },
      pre: { success: 16.8, score: 0.212, source: src.t4 },
      harness: { success: 24.4, score: 0.286, count: 83, source: src.t4 },
    },
  },
  {
    id: "kimi",
    name: "Kimi K3.1 Pro",
    note: "Only the consolidated Robota-Harness was tested. GPT-6.2 Astra with the same harness solves 81 of Kimi's 86 successes.",
    results: {
      none: { success: 5.6, count: 19, source: src.s45 },
      harness: { success: 25.3, count: 86, source: src.s45 },
    },
  },
];

// Stage numbers.
export const CONSOLIDATION = {
  gained: 67, // previously failed episodes now solved
  lost: 30, // previous successes now failed
  extraSuccesses: 37, // 168 - 131
  longHorizon: { before: 24.0, after: 54.0 },
  generalizationRandom: { before: 37.1, after: 35.7 },
  categoriesImproved: 5,
  categories: 6,
  source: src.s42,
} as const;

export type TaskSpot = { name: string; before: number; after: number; of: number; what: string };
export const TASK_SPOTLIGHT: TaskSpot[] = [
  {
    name: "Make Kong",
    before: 0,
    after: 10,
    of: 10,
    what: "Single-arm table staging and regrasping were replaced by a checked two-arm handoff.",
  },
  {
    name: "Play Tic Tac Toe",
    before: 3,
    after: 10,
    of: 10,
    what: "Shared tools localize, pick and place pieces for the moves the controller chooses.",
  },
  {
    name: "Build Tower",
    before: 2,
    after: 0,
    of: 10,
    what: "A task that got worse. Consolidation is not a free win on every task.",
  },
];

// Post-training on 10 RoboWild tasks (Mobile ALOHA), 30 strategy updates per task.
// Two different measures, both published:
//  - final: the selected strategy re-run 4 times per task (Table 3, Table 9). This is the 0.488 vs 0.293 headline.
//  - best development progress so far, averaged over 10 tasks, 4 episodes per checkpoint (Fig. 9).
export type InitId = "scratch" | "pre" | "harness";
export const INIT_LABEL: Record<InitId, string> = {
  scratch: "From scratch",
  pre: "From Harness Pre-training",
  harness: "From Robota-Harness",
};
export const ROBOWILD_FINAL: Record<InitId, { progress: number; successes: number; of: number }> = {
  scratch: { progress: 0.293, successes: 1, of: 40 },
  pre: { progress: 0.392, successes: 2, of: 40 },
  harness: { progress: 0.488, successes: 6, of: 40 },
};
export const ROBOWILD_STEPS = [0, 6, 12, 18, 24, 30] as const;
// Endpoints (0.167, 0.166, 0.412, 0.463, 0.682) are stated in the paper text (Sec. 4.3).
export const ROBOWILD_DEV: Record<InitId, number[]> = {
  scratch: [0.167, 0.314, 0.364, 0.394, 0.404, 0.412],
  pre: [0.129, 0.337, 0.404, 0.459, 0.461, 0.463],
  harness: [0.166, 0.519, 0.549, 0.632, 0.665, 0.682],
};

// Cost and speed for Opus 5.5. Two baselines, never mix them.
export type Baseline = "none" | "pre";
export type CostMetric = { key: string; label: string; unit: string; before: number; after: number; lowerIsBetter: boolean; digits: number };
export type CostView = { baseline: Baseline; title: string; layouts: number; caption: string; metrics: CostMetric[]; source: Source };

export const COST: Record<Baseline, CostView> = {
  none: {
    baseline: "none",
    title: "No harness vs Robota-Harness",
    layouts: 28,
    caption: "Per-episode means on the 28 layouts solved both without a harness and with Robota-Harness.",
    source: src.s42,
    metrics: [
      { key: "time", label: "End-to-end time", unit: "min", before: 12.65, after: 5.19, lowerIsBetter: true, digits: 2 },
      { key: "cost", label: "Estimated model cost", unit: "USD", before: 1.372, after: 0.519, lowerIsBetter: true, digits: 3 },
    ],
  },
  pre: {
    baseline: "pre",
    title: "Harness Pre-training vs Robota-Harness",
    layouts: 101,
    caption: "Per-episode means on the 101 layouts solved by both learned harnesses (Table 2).",
    source: src.t2,
    metrics: [
      { key: "time", label: "End-to-end time", unit: "min", before: 10.12, after: 6.81, lowerIsBetter: true, digits: 2 },
      { key: "cost", label: "Estimated model cost", unit: "USD", before: 1.266, after: 0.69, lowerIsBetter: true, digits: 3 },
      { key: "out", label: "Output tokens", unit: "tokens", before: 18046, after: 5846, lowerIsBetter: true, digits: 0 },
      { key: "total", label: "Total tokens", unit: "tokens", before: 597158, after: 782863, lowerIsBetter: true, digits: 0 },
      { key: "decisions", label: "Controller decisions", unit: "per episode", before: 6.35, after: 17.99, lowerIsBetter: true, digits: 2 },
      { key: "steps", label: "Native control steps", unit: "per episode", before: 503.25, after: 374.19, lowerIsBetter: true, digits: 2 },
    ],
  },
};

// Output generated per controller decision (paper Sec. 4.2, "about").
export const OUTPUT_PER_DECISION = { before: 2840, after: 325 } as const;

// LIBERO transfer with a new platform adapter (Table 5).
export const LIBERO = {
  opus: { before: { n: 28, of: 50 }, after: { n: 40, of: 50 }, costBefore: 1.19, costAfter: 0.29, callsBefore: 33, callsAfter: 5 },
  qwen: { before: { n: 1, of: 48 }, after: { n: 18, of: 48 }, callsBefore: 26, callsAfter: 5.5 },
} as const;

export const LIBRARY = { nativeTools: 42, families: 5, patterns: 4 } as const;

export const REPO_FACTS = {
  stars: 1,
  forks: 0,
  checked: "2026-12-14",
  created: "2026-12-07",
  lastPush: "2026-12-13",
  license: "none",
  snapshot: "32a07f2aec59d54862ba5dba51ce1304ed2049b2",
} as const;

export const AUTHORS =
  'Yunze Liu, Jing Wang, Jin Cao, Haonan Ge, Wenkun He, Zhuoyang Zhang, Dantong Niu, Yunong Liu, Boyi Li, Zhen Dong, Yuke Zhu, Linxi "Jim" Fan, Song Han, Han Cai';

export const pct = (n: number, of: number) => Math.round((n / of) * 1000) / 10;
export const ratio = (before: number, after: number) => Math.round((before / after) * 100) / 100;
export const reduction = (before: number, after: number) => Math.round((1 - after / before) * 1000) / 10;

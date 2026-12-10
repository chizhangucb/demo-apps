// Every number the app shows, with its unit and where it comes from.
// Paper: "MFlashKV: LLM Model and Storage Infrastructure Co-Design for
// High-Performance Sparse Attention Serving", MiniMax, 2026.
// PDF: docs/MFlashKV-MiniMax.pdf in github.com/MiniMax-AI/MFlashKV
// (commit bb41d635687cb3e2e5ae3ab09d13bcba4e5e1ae8). Read 2026-12-10.

export type Sourced<T> = { value: T; unit: string; source: string };

const s = <T,>(value: T, unit: string, source: string): Sourced<T> => ({
  value,
  unit,
  source,
});

export const PAPER_URL =
  "https://github.com/MiniMax-AI/MFlashKV/blob/main/docs/MFlashKV-MiniMax.pdf";
export const REPO_URL = "https://github.com/MiniMax-AI/MFlashKV";
export const BOOKMARK_URL =
  "https://x.com/RyanLeeMiniMax/status/2129608621751505135";
export const SNAPSHOT_COMMIT = "bb41d635687cb3e2e5ae3ab09d13bcba4e5e1ae8";

/** Repo stats as recorded in PLAN.md (gh repo view, 2026-12-10 ~11:50 AM PT). */
export const repoStats = {
  stars: 2840,
  forks: 284,
  license: "MIT",
  fetched: "2026-12-10, about 11:50 AM PT",
  source: "PLAN.md (gh repo view)",
};

// ---------- Cost per GB (Figure 1, page 1) ----------
export type TierId = "hbm" | "dram" | "ssd";

export const tierCost: Record<
  TierId,
  { label: string; low: number; high: number; source: string }
> = {
  hbm: { label: "GPU HBM", low: 220, high: 220, source: "Figure 1, p.1" },
  dram: { label: "Host DRAM", low: 10, high: 34, source: "Figure 1, p.1" },
  ssd: {
    label: "SSD (local or disaggregated pool)",
    low: 1.25,
    high: 1.25,
    source: "Figure 1, p.1",
  },
};

export const dramVsSsdCost = s(
  22,
  "x more expensive than SSD (approx.)",
  "Section 1, p.3",
);

// ---------- KV size per token (Sections 3 and 5.3, 5.4) ----------
// The "256 B per token" in Section 1 is per token PER LAYER: one shared
// 256-dim FP8 vector per token per layer (Section 5.4, p.14). MiniMax-M4
// has 68 layers (Section 3, p.7). So the main KV of one token across the
// whole model is 256 B x 68 = 17,408 B.
export const kvBytesPerTokenPerLayer = s(
  256,
  "B per token per layer (FP8 shared KV)",
  "Section 5.4, p.14; Section 3, p.9",
);
export const modelLayers = s(68, "layers (MiniMax-M4)", "Section 3, p.7");
export const indexBytesPerTokenPerLayer = s(
  18,
  "B per token per layer (FP4 pooled index, stays in HBM)",
  "Section 5.3, p.14",
);
export const blockBytes = s(
  4096,
  "B per 16-token block = one 4 KiB SSD read",
  "Section 5.4 and Figure 9, pp.14 to 15",
);

// ---------- Workload and deployment (Sections 2, 8.1, 8.2) ----------
export const medianSessionGB = s(
  5.48,
  "GB per median DeepSWE session",
  "Section 2, p.6",
);
export const workload = {
  sessions: s(429, "DeepSWE sessions, 10 replicas each", "Section 8.1, p.21"),
  requests: s(51225, "requests", "Section 8.1, p.21"),
  promptTokens: s(114.4e3, "tokens mean prompt", "Section 8.1, p.21"),
  historyTokens: s(113.8e3, "tokens mean session history", "Section 8.1, p.21"),
  newInputTokens: s(0.65e3, "tokens mean new input", "Section 8.1, p.21"),
  outputTokens: s(0.77e3, "tokens mean output", "Section 8.1, p.21"),
};
export const deployment = {
  ssds: s(32, "NVMe SSDs across 4 nodes over RoCEv2", "Section 3, p.7; Section 8.1, p.21"),
  decodeRanks: s(16, "data-parallel attention ranks (one decode instance)", "Section 8.1, p.21"),
  hbmPoolTokensPerRank: s(5.45e6, "tokens HBM KV pool per decode rank", "Section 8.2, p.23"),
  residentTokensPerRankAt1152: s(7.7e6, "tokens resident per rank at 1,152 sessions", "Section 8.2, p.23"),
  dramStorePerDecodeNodeTB: s(1.4, "TB pinned DRAM KV store per decode node (MFlashKV DRAM run)", "Section 8.1, p.21"),
  maxDramPerNodeTB: s(4, "TB DRAM, the most a server node has", "Section 1, p.3"),
};

// ---------- Raw I/O (Table 1, Section 3; Section 8.5) ----------
export const readLatency = [
  { path: "Local, fio at QD1", blocks: 1, p50: 32.3, p99: 37.1 },
  { path: "Remote, single read", blocks: 1, p50: 65.6, p99: 82.4 },
  { path: "Remote, batched", blocks: 64, p50: 137.0, p99: 155.7 },
  { path: "Remote, serial completion", blocks: 16, p50: 802.1, p99: 825.6 },
] as const;
export const readLatencySource = "Table 1, Section 3, p.7 (microseconds)";
export const gpuIssuedMiops = s(
  28.2,
  "million 4 KiB random reads per second, GPU-issued, 8 SSDs",
  "Section 3, p.8 (Figure 3a)",
);
export const bandwidthScaling = s(
  7.92,
  "x bandwidth from 1 to 8 SSDs (99.0% of linear)",
  "Section 8.5, p.28 (Figure 17a)",
);

// ---------- End-to-end replay (Figure 13, p.22; Section 8.2, pp.22 to 23) ----------
export type SystemId = "hbm" | "mflashkv" | "dram" | "janus" | "hicache";
export const systemLabels: Record<SystemId, string> = {
  hbm: "All-HBM",
  mflashkv: "MFlashKV (SSD)",
  dram: "MFlashKV (DRAM)",
  janus: "Janus (SSD)",
  hicache: "HiCache",
};

export type ReplayRow = {
  system: SystemId;
  throughputK: number; // K output tokens/s
  p50: number; // ms TPOT
  p90: number;
  p99: number;
  readStallPct: number | null; // null = N/A in the paper
};

export type ReplayPoint = {
  sessions: number;
  note: string;
  rows: ReplayRow[];
};

export const replay: ReplayPoint[] = [
  {
    sessions: 768,
    note: "KV fits in HBM. All five systems ran.",
    rows: [
      { system: "hbm", throughputK: 38.8, p50: 14.2, p90: 16.5, p99: 20.2, readStallPct: null },
      { system: "mflashkv", throughputK: 38.5, p50: 14.2, p90: 16.7, p99: 20.6, readStallPct: 1.7 },
      { system: "dram", throughputK: 37.0, p50: 15.1, p90: 17.6, p99: 21.8, readStallPct: 0.0 },
      { system: "janus", throughputK: 22.6, p50: 27.8, p90: 32.2, p99: 39.3, readStallPct: 23.4 },
      { system: "hicache", throughputK: 38.5, p50: 14.8, p90: 17.1, p99: 21.0, readStallPct: null },
    ],
  },
  {
    sessions: 1152,
    note: "KV exceeds HBM and fills host DRAM. All-HBM collapses to 2.1K tokens/s (recomputes evicted history) and is not plotted in Figure 13.",
    rows: [
      { system: "mflashkv", throughputK: 47.6, p50: 17.1, p90: 19.9, p99: 24.7, readStallPct: 0.8 },
      { system: "dram", throughputK: 42.9, p50: 19.5, p90: 22.8, p99: 28.5, readStallPct: 0.0 },
      { system: "janus", throughputK: 27.0, p50: 35.5, p90: 41.3, p99: 50.7, readStallPct: 22.7 },
      { system: "hicache", throughputK: 38.6, p50: 23.3, p90: 27.3, p99: 33.8, readStallPct: null },
    ],
  },
  {
    sessions: 1536,
    note: "Beyond DRAM. Only the SSD systems ran.",
    rows: [
      { system: "mflashkv", throughputK: 51.6, p50: 21.2, p90: 24.7, p99: 30.4, readStallPct: 0.3 },
      { system: "janus", throughputK: 31.8, p50: 41.1, p90: 47.7, p99: 60.3, readStallPct: 20.5 },
    ],
  },
  {
    sessions: 1920,
    note: "Largest load run. Only the SSD systems ran.",
    rows: [
      { system: "mflashkv", throughputK: 53.8, p50: 23.1, p90: 26.6, p99: 32.8, readStallPct: 0.2 },
      { system: "janus", throughputK: 35.7, p50: 45.9, p90: 52.9, p99: 64.9, readStallPct: 20.6 },
    ],
  },
];
export const replaySource = "Figure 13, p.22; Section 8.2, pp.22 to 23";
export const allHbmCollapseAt1152K = s(2.1, "K tokens/s", "Section 8.2, p.23");
export const throughputVsHbmAt768 = s(99.3, "% of All-HBM throughput", "Section 8.2, p.22");

/** Plan numbers changed after reading the PDF. Shown in the Sources panel. */
export const corrections = [
  "Median session KV (5.48 GB) is in Section 2, p.6, not Section 6.",
  "\"256 B per token\" is per token per layer. Main KV is 256 B x 68 layers = 17,408 B per token for the whole model.",
  "\"About 120 GB/s across 8 SSDs\" is not stated in the paper (Figure 17a has no labeled value). Replaced with the stated 7.92x scaling from 1 to 8 SSDs at 99.0% of linear (Section 8.5, p.28).",
  "At 1,536 and 1,920 sessions only MFlashKV (SSD) and Janus ran. At 1,152, All-HBM is not plotted (it collapses to 2.1K tokens/s).",
  "Figure 3a labels the GPU-issued peak 28.7 MIOPS; the text says 28.2. The app uses the text value.",
];

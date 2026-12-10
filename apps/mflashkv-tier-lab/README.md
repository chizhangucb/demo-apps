# MFlashKV Tier Lab

A single-user explainer for [MFlashKV](https://github.com/MiniMax-AI/MFlashKV), MiniMax's open-source NVMe I/O engine that lets GPU kernels read and write an LLM's KV cache (its short-term memory of a conversation) on SSDs instead of GPU memory.

- **Tier calculator.** Set concurrent agent sessions and history length. See total KV in GB, the cost to hold it in GPU HBM ($220/GB), host DRAM ($10 to $34/GB) or SSD ($1.25/GB), and which tiers fit the paper's testbed capacities. Formulas are in the "How this is computed" drawer. This is an estimate from published per-GB prices, not a quote.
- **Replay.** MiniMax's published end-to-end results at 768, 1,152, 1,536 and 1,920 concurrent sessions: time per output token (P50, P90, P99), throughput and read stall. Only published points, nothing interpolated. Not a live run.
- **How it works.** An animated diagram of the GPU-driven read path (4 KiB requests, IoLink queue pair, doorbell, blocks landing in HBM), with the paper's measured read latencies.
- **Sources.** Each number with its figure, table or section and page in the paper, plus the list of plan numbers corrected after reading the PDF.

## What it is not

It does not run MFlashKV. MFlashKV needs a Hopper-or-newer NVIDIA GPU (or Ascend 950), a dedicated NVMe SSD, and a Linux kernel module (`mflashkv_target.ko`) that takes exclusive control of the SSD controller. No API keys, no live model calls, no environment variables.

## Run

```sh
bun install
bun run dev      # http://localhost:3000
bun test         # calculator math
bun run build
```

## Data

All numbers live in `src/data/published.ts`, each with its unit and source. The calculator math is in `src/lib/tiers.ts`:

- Main KV per token: 256 B per token per layer (FP8 shared KV, Section 5.4, p.14) x 68 layers (Section 3, p.7) = 17,408 B.
- HBM capacity: 5.45M tokens per decode rank (Section 8.2, p.23) x 16 ranks (Section 8.1, p.21).
- DRAM capacity: 1.4 TB per decode node (Section 8.1, p.21) x 2 decode nodes. The node count is an assumption (16 ranks at 8 GPUs per node).
- Default history: 107K tokens per session, from 7.7M resident tokens per rank at 1,152 sessions (Section 8.2, p.23).

## Credit

MFlashKV and its paper, "MFlashKV: LLM Model and Storage Infrastructure Co-Design for High-Performance Sparse Attention Serving", are by MiniMax. MFlashKV is MIT licensed, Copyright (c) 2026 MiniMax-AI (see `PLAN-data/MFlashKV-LICENSE`). This app ships none of its code and is not affiliated with MiniMax.

- Announcement: https://x.com/RyanLeeMiniMax/status/2129608621751505135
- Repo: https://github.com/MiniMax-AI/MFlashKV (snapshot `bb41d635687cb3e2e5ae3ab09d13bcba4e5e1ae8`)
- Paper: https://github.com/MiniMax-AI/MFlashKV/blob/main/docs/MFlashKV-MiniMax.pdf

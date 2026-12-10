# MFlashKV Tier Lab: PLAN

## Goal

Build `apps/mflashkv-tier-lab/`, a single-user Next.js + Bun app in this repository, deployed later to Vercel production (not in this build PR). It explains MiniMax's MFlashKV, an open-source NVMe I/O engine that lets GPU kernels read and write an AI model's KV cache (its short-term memory of a conversation) on SSDs instead of GPU memory. The visitor sets how many agent sessions are running and how long their history is, and sees where that memory can live (GPU HBM, host DRAM, SSD), what it costs per GB, and whether it fits. A replay of MiniMax's published 768-session run shows SSD-backed KV matching all-HBM speed. Everything is computed from published numbers. Nothing runs the engine, and the app works with zero secrets.

Source: bookmark https://x.com/RyanLeeMiniMax/status/2129608621751505135, repo https://github.com/MiniMax-AI/MFlashKV, paper https://github.com/MiniMax-AI/MFlashKV/blob/main/docs/MFlashKV-MiniMax.pdf (raw: https://raw.githubusercontent.com/MiniMax-AI/MFlashKV/main/docs/MFlashKV-MiniMax.pdf). All returned HTTP 200 on 2026-12-10. GitHub data fetched 2026-12-10 around 11:50 AM PT with `gh repo view`: 2,840 stars, 284 forks, license MIT, created 2026-12-05, last push 2026-12-10. Snapshot commit `bb41d635687cb3e2e5ae3ab09d13bcba4e5e1ae8`. LICENSE vendored at `PLAN-data/MFlashKV-LICENSE` ("Copyright (c) 2026 MiniMax-AI"). The app ships no MFlashKV code; credit the repo, paper and MiniMax in the UI and README.

## Background (embedded facts)

Verified from the bookmark text (Ryan Lee, 2026-12-06): "Today we're open-sourcing MFlashKV, a high-performance NVMe I/O engine for KV caching on SSDs. Estimated cost per GB: HBM $220, DRAM $10 to 34, SSD $1.25. In a 768-session MiniMax-M4 replay, SSD-backed KV matched all-HBM at 14.2 ms median per output token."

Verified from the README: accelerator kernels read and write 4 KiB NVMe blocks. Each IoLink owns one NVMe I/O queue pair. Initiators: NVIDIA CUDA (Hopper or newer, local NVMe or RoCEv2 via DOCA GPUNetIO) and Ascend 950 AIV (UDMA). A Linux kernel module (`mflashkv_target.ko`) takes exclusive control of the SSD controller. This needs special GPU servers and a dedicated SSD, which is why the demo cannot run it.

From the paper, extracted by an assistant and NOT yet checked against the PDF. **The build session must read the PDF and confirm or correct every number below before using it, citing figure, table or section and page in the app.** Drop any number it cannot find.

- Cost per GB (Figure 1): HBM $220, DRAM $10 to 34, local SSD $1.25, disaggregated SSD pool $1.25. Text: DRAM about 22x the cost of SSD.
- Replay setup (Section 8.1): MiniMax-M4, 3T-parameter class; disaggregated pool of 32 NVMe SSDs across four nodes over RoCEv2; 429 DeepSWE sessions (51,225 requests) replayed closed-loop with ten replicas; mean request is a 114.4K-token prompt (113.8K history plus 0.65K new) generating 0.77K output tokens. Median session KV about 5.48 GB (Section 6).
- 768 sessions (Figure 13, Section 8.2), time per output token in ms, P50 / P90 / P99: All-HBM 14.2 / 16.5 / 20.2; MFlashKV SSD 14.2 / 16.7 / 20.6; MFlashKV DRAM 15.1 / 17.6 / 21.8; Janus SSD 27.8 / 32.2 / 39.3; HiCache 14.8 / 17.1 / 21.0. Throughput: MFlashKV 38.5K tokens/s vs All-HBM 38.8K (99.3%); MFlashKV DRAM 37.0K. Read stall: MFlashKV 1.7% of decode time, Janus 23.4%.
- Capacity (Section 8.2): HBM fits up to 768 sessions, DRAM up to 1,152, SSD runs reported at 1,536 and 1,920. A node has up to 4 TB DRAM (Section 1).
- Raw I/O (Table 1, Section 3, Figures 3 and 17): 4 KiB read latency P50 local fio QD1 32.3 us, remote single 65.6 us, remote batched 64 blocks 137.0 us; up to 28.2 MIOPS GPU-issued random reads; about 120 GB/s across 8 SSDs.
- Known inconsistency to resolve: the extraction says "256 B per token" of KV, which does not match 5.48 GB per median session. Find the true per-token KV size (it may be per layer) or leave it out.

## MVP and acceptance criteria

1. **First load shows the headline.** Default view: 768 sessions, the published mean context, a three-tier bar (HBM, DRAM, SSD) with GB needed, cost at each tier's $/GB, and a fit or overflow marker, plus the replay card showing P50 14.2 ms for All-HBM and SSD. Works with zero secrets.
2. **Tier calculator.** Sliders: concurrent sessions (for example 100 to 5,000) and history length in tokens (or GB per session). Shows total KV GB, cost to hold it on each tier (DRAM shown as a $10 to 34 range), and which tiers fit using the paper's capacity figures. Formulas visible in a "How this is computed" drawer. Label it as an estimate from published per-GB prices, not a quote.
3. **Replay view.** The published 768-session results as a chart: TPOT P50 / P90 / P99 per system, throughput, read stall. If the paper has results at higher session counts (1,152, 1,536, 1,920), add a session-count toggle with only published points, no interpolation. Labeled "Published results, replayed from the paper. Not a live run."
4. **How it works.** A short animated diagram: GPU kernel builds 4 KiB read requests, rings the SSD doorbell over an IoLink queue pair, blocks land back in GPU memory. Plain words, with the raw I/O numbers from point 1 of Background once verified.
5. **Provenance.** Sources panel: bookmark, repo, paper with page and figure for each number, star count with fetch date, MIT credit. Note plainly that the demo does not run MFlashKV and why (Hopper GPU, dedicated NVMe, kernel module).

## MVP outs

- Running MFlashKV or any GPU or SSD code.
- Interpolated or invented performance numbers.
- Live LLM calls; no API keys.
- Creating the Vercel project, editing the root README Live demos table, creating a repo, or touching sibling apps.

## Stack

- Next.js App Router, React and TypeScript, matching recent sibling apps. Bun for everything. Write `bunfig.toml` with `[install] minimumReleaseAge = 259200` before the first install.
- shadcn/ui for chrome, Recharts (or plain SVG) for charts. All data in one typed file with a source field per number.
- No env vars. Commit `.env.example` saying none are required (see `apps/efe-agent-arena/.env.example`).
- Vercel Root Directory `apps/mflashkv-tier-lab`.

## Tasks

1. Read the paper PDF; write `src/data/published.ts` with every number, its unit, and its source (figure or table, section, page). Resolve the per-token KV question.
2. Scaffold under `apps/mflashkv-tier-lab/` only. bunfig first, then install, then shadcn.
3. Calculator with unit tests for the math (GB, cost per tier, fit rules).
4. Replay charts, how-it-works diagram, sources panel.
5. README: what it is and is not, credit, sources, how to run.

## Screenshot proof requirements

In the PR body link a Claude artifact or other off-repo host (commit no media) with stills of: (1) first load, (2) calculator at 1,920 sessions showing HBM and DRAM overflow, (3) the replay chart, (4) the how-it-works diagram, (5) the sources panel. Real content, not loading states.

## Build instructions for the coding session

Build only in `apps/mflashkv-tier-lab/` plus, in the build PR, moving tracking slug `mflashkv-tier-lab` from `proposed` to `built` in `tracking/seen-bookmarks.json`. Branch `demo-mflashkv-tier-lab`, one PR to `main`. Do not create the Vercel project, do not edit the root README Live demos table, do not create a repo, do not touch sibling apps. No secrets. No em dashes or en dashes anywhere you write. In the PR body, list any Background number you corrected or dropped after reading the paper. If the paper link fails to load, stop and report it rather than using unverified numbers.

## Deferred

- Ascend path explainer.
- Cost per session-hour including SSD wear and power.

# JEPA Scaling Lab: PLAN

## Goal

Build `apps/jepa-scaling-lab/`, a single-user Next.js + Bun app in this repository, deployed later to Vercel production (not in this build PR). It explains the LeVJEPA scaling laws from a Yale-led team: how a video JEPA encoder (a model that learns by predicting in representation space, not pixels) should split extra compute between model size and training data. The visitor moves a compute slider and sees the compute-optimal model size and data for LeVJEPA side by side with Chinchilla (the classic rule for text LLMs) and Chimera, plus the predicted test loss from the paper's fitted law. Everything is computed in the browser from the paper's published formulas and exponents. No model runs, and the app needs zero secrets.

Source: bookmark https://x.com/ZeyiAndyLiu/status/2128862564201423214, paper https://arxiv.org/abs/2612.06223 (v2, 4 Dec 2026, CC BY 4.0, HTML at https://arxiv.org/html/2612.06223v2), project site https://jepa-scaling.github.io/, training repo https://github.com/sous-group/lejepa-scaling, data repo https://github.com/sous-group/lejepa-scaling-data, checkpoints https://huggingface.co/sous-group/lejepa-scaling. Bookmark, paper, site and repo returned HTTP 200 on 2026-12-11. GitHub data fetched 2026-12-11 with `gh repo view`: 7 stars, 0 forks, top-level LICENSE MIT (project-owned code only; some encoder code in the repo is CC BY-NC 4.0 per its `LICENSES/README.md`), created 2026-12-02, last push 2026-12-04. Snapshot commit `1d1a7e7b0c008ddf52a34600d2d2fd98915c882c`. The app ships no code from the repo; it uses published numbers with citation. Credit authors: Andy Zeyi Liu, Haoran Sun, Yagiz Devre, Lukas Kuhn, Michael Li, Lucas Maes, Lucas Baker, Randall Balestriero, John Sous.

## Background (embedded facts, from the project site and abstract on 2026-12-11)

- Encoders from 5.5M to 1.01B parameters, pretrained on about 170,000 hours of video (BVD-V-55M, PE Video, K710, Something-Something v2, mixture 70/15/10/5 per the repo README).
- Encoder sizes (site PCA panel and repo README): ViT-T 5.5M, ViT-S 21.6M (21,590,016), ViT-B 85.6M (85,647,360), ViT-L 303M (303,099,904), ViT-H 631M (630,666,240), ViT-G 1.01B (1,011,094,016). All five preset runs use 299,362 optimizer updates at global batch 1,024 clips; 16 frames at 8 fps per clip; trained on eight AMD MI355X GPUs.
- Converged law (full corpus): `loss(N, D) = 0.110 + 7.969 * N_eff^-0.264 + 25.483 * D_eff^-0.326`. `D_eff` discounts repeated visits to video segments; `N_eff` accounts for diminishing returns when the encoder is large relative to distinct segments seen. **The exact definitions of N_eff and D_eff (and the units of D and the compute formula C) are in the paper, not on the site. The build must read the paper HTML and implement them exactly, citing equation numbers. If it cannot find them, it must not invent them; use only the fresh-data exponents below and say the converged law is shown as a formula, not a calculator.**
- Out-of-sample check: on four held-out ViT-L data-subset runs, mean absolute percentage error 1.31% across all checkpoints, max 4.19%, 1.16% at converged checkpoints.
- At the end of the first pass over BVD, the slope of optimal clip draws against optimal encoder size drops from 0.845 to 0.615.
- Nominal-pass (fresh data) law: data exponent rises 0.326 to 0.514, model exponent 0.264 to 0.251. With fresh data, 10x compute means about 5.0x parameters and 2.2x clips; optimal clip draws scale as `T* ∝ N*^0.489`, about the square root of model size.
- Fresh-data exponent table (site): alpha, beta, a, b, gamma, rho.
  - LeVJEPA fresh-data law: 0.251, 0.514, 0.699, 0.342, 0.176, 0.489
  - Chimera: 0.330, 0.394, 0.544, 0.456, 0.180, 0.838
  - Chinchilla: 0.339, 0.285, 0.457, 0.543, 0.155, 1.190
  - `a` and `b`: how optimal model size and data grow with compute (N* ∝ C^a, D* ∝ C^b). `rho`: how optimal data grows with model size. `gamma`: how reducible loss falls with compute. Data units differ: clips for LeVJEPA, visual tokens for Chimera, text tokens for Chinchilla; Chimera counts activated parameters. So compare growth multipliers normalized to a reference budget, never raw sizes across laws (the site's own Figure 8 does this).
- Downstream correlation (Pearson r between test loss and score): ImageNet-1K -0.898, SSv2 -0.985, LIBERO -0.871.

## MVP and acceptance criteria

1. **First load shows the headline.** A "10x more compute" card: LeVJEPA (fresh data) 5.0x model, 2.2x data; Chinchilla multipliers computed from its a and b (10^0.457 about 2.86x model, 10^0.543 about 3.49x data); Chimera likewise. Plain-words line: "Video JEPA puts most new compute into model size; Chinchilla splits it roughly evenly." Works with zero secrets.
2. **Compute slider.** Log slider over 1x to 10,000x of a reference budget. Two charts: optimal model size multiplier and optimal data multiplier vs compute, one line per law, normalized at 1x (matching the site's Figure 8 approach). A third chart: optimal data vs optimal model size (slope rho), showing LeVJEPA's square-root line against Chinchilla's steeper one.
3. **Loss explorer.** Using the converged law: choose an encoder from the six sizes (or a free N) and a data amount, see predicted test loss and its three parts (floor 0.110, model term, data term). Only if the build implements N_eff and D_eff exactly from the paper; otherwise show the formula with term explanations and the out-of-sample accuracy, labeled "formula only".
4. **Why it matters.** The downstream correlation numbers with one line each, and the "first pass over BVD" slope change (0.845 to 0.615) explained in plain words: once every video segment has been seen, more passes help less, so compute shifts to model size.
5. **Provenance.** Sources panel with every number's source (site section, paper equation or table), star count with fetch date, licenses, author credit, and a plain note: "Formulas and exponents from the paper. No model runs here; the encoders need multi-GPU AMD MI355X training."

## MVP outs

- Running or downloading any checkpoint; inference of any kind.
- Fitting new laws or inventing N_eff or D_eff definitions.
- Absolute compute or dollar estimates unless the paper gives the compute formula and units.
- Copying figures or code from the repo or site.
- Creating the Vercel project, editing the root README Live demos table, creating a repo, or touching sibling apps.

## Stack

- Next.js App Router, React and TypeScript, matching recent sibling apps. Bun for everything. Write `bunfig.toml` with `[install] minimumReleaseAge = 259200` before the first install.
- shadcn/ui for chrome, Recharts (or plain SVG) with log axes.
- All constants in one typed data file with a source per number.
- No env vars. Commit `.env.example` saying none are required (see `apps/efe-agent-arena/.env.example`).
- Vercel Root Directory `apps/jepa-scaling-lab`.

## Tasks

1. Read the paper HTML; confirm every Background number and record the N_eff, D_eff and compute definitions with equation numbers, or record that they are absent.
2. Scaffold under `apps/jepa-scaling-lab/` only. bunfig first, then install, then shadcn.
3. Math module with unit tests: 10x multipliers match the site (LeVJEPA 5.0x and 2.2x within rounding), normalization at the reference budget, rho line, converged loss at a known point if implemented.
4. UI: headline card, slider and three charts, loss explorer, why-it-matters, sources panel.
5. README: what it is and is not, credit, sources, licenses, how to run.

## Screenshot proof requirements

In the PR body link a Claude artifact or other off-repo host (commit no media) with stills of: (1) first load headline, (2) slider at 1,000x with all three charts, (3) loss explorer (or formula-only state), (4) sources panel. Real content, not loading states.

## Build instructions for the coding session

Build only in `apps/jepa-scaling-lab/` plus, in the build PR, moving tracking id `2128862564201423214` (slug `jepa-scaling-lab`) from `proposed` to `built` in `tracking/seen-bookmarks.json`. Branch `demo-jepa-scaling-lab`, one PR to `main`. Do not create the Vercel project, do not edit the root README Live demos table, do not create a repo, do not touch sibling apps. No secrets. No em dashes or en dashes anywhere you write. In the PR body list any Background number you corrected or dropped after reading the paper. If a link in this PLAN fails to load, use the facts embedded here and stop to report the failed link rather than searching elsewhere or inventing numbers.

## Deferred

- Patch-token PCA viewer from the published checkpoints (needs inference).
- Downstream score predictor from loss.

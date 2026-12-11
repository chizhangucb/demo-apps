# JEPA Scaling Lab

A single-user Next.js + Bun app that explains the LeVJEPA scaling laws: how a video JEPA encoder (a model that learns by predicting in representation space, not pixels) should split extra compute between model size and training data. Move a compute slider to see the compute-optimal model size and data for LeVJEPA next to Chimera and Chinchilla, and use the loss explorer to get the predicted test loss from the paper's converged law.

Everything is computed in the browser from the paper's published formulas and exponents. No model runs here, nothing is downloaded, and the app needs zero secrets.

## What it shows

- **10x headline.** Compute-optimal growth for 10x compute under each fresh-data law (paper Table 5): LeVJEPA 5.00x model and 2.20x clips, Chimera 3.50x and 2.86x, Chinchilla 2.86x and 3.49x.
- **Compute slider (1x to 10,000x).** Three log-log charts normalized at a reference budget, as in the paper's Figure 9: optimal model size (C^a), optimal data (C^b), and optimal data vs optimal model size (slope rho).
- **Loss explorer.** Paper Eq. (9), `loss = 0.110 + 7.969 N_eff^-0.264 + 25.483 D_eff^-0.326`, with N_eff (Eq. 7 and 8), D_eff (Eq. 6) and compute C = F(N) T (Eq. 5) implemented exactly. Pick a ladder encoder or type a size, set clip draws, and see the loss split into floor, model term and data term.
- **Why it matters.** Pearson r between test loss and ImageNet-1K, SSv2 and LIBERO scores, and the 0.845 to 0.615 slope change after the first pass over BVD-V-55M.
- **Sources.** Every number with its paper equation, table or section.

## What it is not

- Not a model: no checkpoints are run or downloaded.
- Not a new fit: no exponents are fitted here.
- The per-source segment counts M_s are not printed in the paper. They are derived from stated numbers (Table 1 weights, the 8.3, 11.0 and 44.5 passes at the end of one BVD pass, and T = 1.39e8 at that point). Unit tests check them against four other published values: 73% fresh draws in the nominal pass, D_eff about 0.86 T at its end, the end-of-training data and model terms, and the 0.845 to 0.615 slope change.

## Credit and sources

Paper: Andy Zeyi Liu, Haoran Sun, Yagiz Devre, Lukas Kuhn, Michael Li, Lucas Maes, Lucas Baker, Randall Balestriero, John Sous. *Scaling Laws for End-to-End LeVJEPA Pretraining: Compute- and Data-Efficient Representation Learning.* arXiv:2612.06223 v2, 4 Dec 2026, CC BY 4.0. https://arxiv.org/abs/2612.06223

- Project site: https://jepa-scaling.github.io/
- Training code: https://github.com/sous-group/lejepa-scaling (MIT for project-owned code; some encoder code CC BY-NC 4.0 per its `LICENSES/README.md`)
- Data tooling: https://github.com/sous-group/lejepa-scaling-data
- Checkpoints: https://huggingface.co/sous-group/lejepa-scaling
- Bookmark: https://x.com/ZeyiAndyLiu/status/2128862564201423214

This app ships no code or figures from those sources; it uses the published numbers with citation. All constants live in `src/lib/data.ts` with a source per number; the math is in `src/lib/scaling.ts`.

## Run

```sh
bun install
bun run dev        # http://localhost:3000
bun test           # 14 unit tests for the math
bun run typecheck
bun run lint
bun run build
```

No environment variables are required (see `.env.example`). `scripts/record.mjs` captures the proof stills and video with Playwright against a running server. Vercel Root Directory: `apps/jepa-scaling-lab`.

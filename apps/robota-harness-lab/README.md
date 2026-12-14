# Robota Harness Lab

A single-user Next.js + Bun app that explains Robota-RSI: a coding agent keeps rewriting a robot agent's harness (a strategy plus a library of executable tools) from execution feedback, while the model's weights never change. On RoboDojo this takes Opus 5.5 from 9.1% to 49.4% success.

Everything shown comes from the published paper and project site. No simulator, robot or model runs here, nothing is downloaded, and the app needs zero secrets.

## What it shows

- **Headline.** Opus 5.5 on RoboDojo: 31 vs 168 successes out of 340 episodes, as two 340-cell grids, with the model weights unchanged.
- **Three-stage stepper.** Pre-training, Consolidation and Post-training, each in plain words, with that stage's numbers and its improve loop (propose, test, evaluate, keep or revert).
- **Cost view.** A baseline toggle between "without harness" (28 jointly solved layouts: 2.44x faster, 62.2% cheaper) and "Harness Pre-training" (101 matched layouts: 1.49x faster, 45.5% cheaper, 67.6% fewer output tokens, plus decisions, total tokens and control steps). An episode clock plays both sides at their published mean durations.
- **One skill call.** An animated walk-through of `carry(object, target)` and the drop in generated text per decision from about 2,840 to 325 tokens.
- **Transfer.** Opus 5.5, GPT-6.2 Astra, PEAR and Kimi K3.1 Pro with and without the Opus-built harness, plus LIBERO and the real dual-arm robot.
- **Task spotlight.** Make Kong, Tic Tac Toe and Build Tower before vs after consolidation, with the 67 gained and 30 lost episodes.
- **Sources.** Every number tied to a paper table or section.

## What it is not

- Not a replay. No per-episode traces or call logs are published, so the grids, episode clock and `carry` walk-through are our own illustrations of published means and descriptions.
- Not a simulator. RoboDojo needs a GPU simulator and the harness code is not public.
- RoboWild has two published measures. 0.488 vs 0.392 vs 0.293 is the final test of the selected strategy (Table 3). The curves ending at 0.682, 0.463 and 0.412 are the best development progress (Fig. 9); their endpoints are in the paper text and the middle points are read from the project blog chart.

## Credit and sources

Paper: Yunze Liu, Jing Wang, Jin Cao, Haonan Ge, Wenkun He, Zhuoyang Zhang, Dantong Niu, Yunong Liu, Boyi Li, Zhen Dong, Yuke Zhu, Linxi "Jim" Fan, Song Han, Han Cai. *Robota-RSI: Toward Unified Harness Pre-Training, Consolidation, and Post-Training for Robot-Use Agents.* arXiv:2612.13193 v1, 8 Dec 2026 (arXiv non-exclusive license). https://arxiv.org/abs/2612.13193

- Project site: https://robota-ai.github.io/robota-rsi/ (also `blog.html` and `tools.html`)
- Site repo: https://github.com/robota-ai/robota-rsi (1 star, 0 forks on 2026-12-14, **no license file**)
- Bookmark: https://x.com/yunongliu1/status/2130680115957047485

Because the repo has no license, this app copies nothing from it: no code, JSON, images, posters or videos. It uses published numbers and short attributed facts with links. All numbers live in `src/lib/data.ts` with a source for each one.

## Run

```sh
bun install
bun run dev        # http://localhost:3000
bun test           # 12 unit tests: counts vs percentages, ratio math
bun run typecheck
bun run lint
bun run build
```

No environment variables are required (see `.env.example`). `scripts/record.mjs` captures the proof stills and video with Playwright against a running server. Vercel Root Directory: `apps/robota-harness-lab`.

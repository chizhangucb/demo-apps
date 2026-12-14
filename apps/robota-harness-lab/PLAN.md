# Robota Harness Lab: PLAN

## Goal

Build `apps/robota-harness-lab/`, a single-user Next.js + Bun app in this repository, deployed later to Vercel production (not in this build PR). It explains Robota-RSI: a coding agent keeps rewriting a robot agent's harness (a strategy plus an executable tool library) from execution feedback, while the model's weights never change. The visitor walks the three stages (pre-training, consolidation, post-training), compares the same model with and without the harness on published per-episode means, sees one native skill call (`carry`) step through its checks, and sees how the harness transfers unchanged to other models. Everything comes from published numbers. No simulator, no model calls, zero secrets.

Source: bookmark https://x.com/yunongliu1/status/2130680115957047485, project site https://robota-ai.github.io/robota-rsi/ (also `blog.html` and `tools.html`), paper https://arxiv.org/abs/2612.13193 (v1, 8 Dec 2026, arXiv non-exclusive license; HTML https://arxiv.org/html/2612.13193v1), site repo https://github.com/robota-ai/robota-rsi. All returned HTTP 200 on 2026-12-14. GitHub data fetched 2026-12-14 with `gh repo view`: 1 star, 0 forks, created 2026-12-07, last push 2026-12-13, **no license file**. Snapshot commit `32a07f2aec59d54862ba5dba51ce1304ed2049b2`.

**What exists and what does not (checked 2026-12-14):** the repo is the project website only (HTML, JS, posters, short videos, per-tool JSON for the tools gallery). There is no harness code and **no per-episode run logs or call traces are published**. So the app cannot replay individual runs call by call. It shows published per-episode means and the site's own illustrated examples, rebuilt in our own words and visuals. Do not claim a recorded run is being replayed.

**License rule:** with no license on the repo and a non-exclusive arXiv license, copy nothing: no code, JSON, images, posters, videos or figure art. Numbers and short attributed facts only, with links. Credit Yunze Liu and coauthors (14 authors incl. Yuke Zhu, Linxi "Jim" Fan, Song Han, Han Cai).

## Background (embedded facts, from the project site and abstract on 2026-12-14)

RoboDojo, 34 configurations (27 tasks plus 7 randomized variants), 10 episodes each, 340 episodes per setting. Success and task score (site results table, citing paper Tables 1, 2 and 4):

| Model | Setting | Success | Task score |
| --- | --- | --- | --- |
| Opus 5.5 | Without harness | 9.1% (31/340) | 0.117 |
| Opus 5.5 | Harness Pre-training | 38.5% (131/340) | 0.485 |
| Opus 5.5 | Robota-Harness | 49.4% (168/340) | 0.549 |
| GPT-6.2 Astra | Without harness | 40.0% | 0.474 |
| GPT-6.2 Astra | Harness Pre-training | 48.5% | 0.563 |
| GPT-6.2 Astra | Robota-Harness | 65.3% | 0.717 |
| PEAR (Qwen3.8-27B) | Without harness | 2.1% (7) | 0.030 |
| PEAR | Harness Pre-training | 16.8% | 0.212 |
| PEAR | Robota-Harness | 24.4% (83) | 0.286 |

Kimi K3.1 Pro: 5.6% to 25.3% with the Opus-consolidated harness. GPT-6.2 Astra and PEAR use the Opus-built harness unchanged.

Cost and speed, Opus 5.5:
- Versus no harness, on layouts both solve: 12.65 to 5.19 minutes per episode (2.44x faster); model cost $1.372 to $0.519 (62.2% less).
- Pre-training versus Robota-Harness, 101 jointly solved layouts, per-episode means: time 10.12 to 6.81 min (1.49x); model cost $1.266 to $0.690 (45.5% less); output tokens 18,046 to 5,846 (67.6% fewer); total tokens 597,158 to 782,863; controller decisions 6.35 to 17.99; native control steps 503.25 to 374.19; output per decision about 2,840 to 325 tokens. (The abstract's 1.49x and 45.5% are this comparison; the site's 2.44x and 62.2% are versus no harness. Label which baseline every number uses.)

Consolidation task changes (pre-training to Robota-Harness): Make Kong 0/10 to 10/10, Tic-Tac-Toe 3/10 to 10/10, together 17 of the 37 extra successes. Across the panel 67 failures became successes and 30 successes became failures. Long-Horizon 24.0% to 54.0%; Generalization (random) 37.1% to 35.7%. Note: the pitch to Chi called Make Kong "with versus without the harness"; it is actually before versus after consolidation. Use the correct label.

Post-training, 10 RoboWild tasks, mean task progress after RSI steps (blog chart): from scratch 0.167, 0.314, 0.364, 0.394, 0.404, 0.412 at 0, 6, 12, 18, 24, 30 steps; from Harness Pre-training 0.129, 0.337, 0.404, 0.459, 0.461, 0.463; from Robota-Harness 0.166, 0.519, 0.549, 0.632, 0.665, 0.682. The site headline says 0.488 vs 0.293 mean final progress after 30 updates; the abstract says the same. These do not match the chart series above; the build must check the paper and either reconcile (for example, different averaging) or show only the paper's numbers with their table or figure number.

Transfer: LIBERO with a platform adapter, Qwen3.8-27B 2% to 38% (1/48 to 18/48) per site; abstract says LIBERO-Long Opus 5.5 56% to 80% on unseen initial states. Real robot: post-training in a real-to-sim reconstruction of a dual-arm YAM cell transferred to the real robot for Mahjong Kong and Logo Assembly.

Native skill example (site, illustrative): `carry(object, target)` does locate, dry-run reach check to pick an arm (refuses before motion if no arm reaches), pick, place, check placement, one bounded re-pick on a near miss, and returns one compact status. Five tool families: perception and geometry, planning, manipulation, verification, local recovery.

## MVP and acceptance criteria

1. **First load shows the headline.** Opus 5.5 on RoboDojo: 9.1% to 49.4%, shown as 31 vs 168 successes out of 340 (a 340-cell grid, our own visual), with "model weights unchanged" stated. Works with zero secrets.
2. **Three-stage stepper.** Pre-training, Consolidation, Post-training, each with a plain-words explanation, the success or progress numbers for that stage, and the loop: propose edit, test, evaluate across tasks, keep or revert.
3. **Side-by-side cost view.** A baseline toggle (no harness vs Robota-Harness, or Pre-training vs Robota-Harness) showing per-episode time, model cost, output tokens, decisions, with the baseline labeled. An "episode clock" animation can play both sides at their published mean durations, labeled "illustrated from per-episode means, not a recorded run".
4. **One skill call.** An animated walk-through of `carry` in our own diagram: locate, choose arm by dry run, pick, place, check, bounded retry, compact result; plus the output-per-decision contrast (about 2,840 vs 325 tokens).
5. **Transfer panel.** Model picker (Opus 5.5, GPT-6.2 Astra, PEAR, Kimi K3.1 Pro) showing without vs with the Opus-built harness, plus the LIBERO and real-robot notes.
6. **Task spotlight.** Make Kong and Tic-Tac-Toe before vs after consolidation, with the 67 gained / 30 lost honesty note.
7. **Provenance.** Sources panel citing site section or paper table for every number, star count with date, license note, author credit, and "No simulator or model runs here; RoboDojo needs a GPU simulator and the harness code is not public."

## MVP outs

- Replaying individual runs, call traces or videos (none are published under a reusable license).
- Running any simulator, robot or model; API keys.
- Copying any asset or code from the site repo.
- Creating the Vercel project, editing the root README Live demos table, creating a repo, or touching sibling apps.

## Stack

- Next.js App Router, React and TypeScript, matching recent sibling apps. Bun for everything. Write `bunfig.toml` with `[install] minimumReleaseAge = 259200` before the first install.
- shadcn/ui for chrome, Recharts or plain SVG, CSS or SVG animation for the skill walk-through and episode clock.
- All numbers in one typed data file with a source per number.
- No env vars. Commit `.env.example` saying none are required (see `apps/efe-agent-arena/.env.example`).
- Vercel Root Directory `apps/robota-harness-lab`.

## Tasks

1. Read the paper HTML; confirm every Background number with its table or figure, resolve the RoboWild 0.488 / 0.293 question, and note corrections.
2. Scaffold under `apps/robota-harness-lab/` only. bunfig first, then install, then shadcn.
3. Data file and unit tests (percent and count consistency, e.g. 168/340 = 49.4%; ratio math for 2.44x, 62.2%, 1.49x, 45.5%, 67.6%).
4. UI: headline grid, stage stepper, cost view, skill walk-through, transfer panel, task spotlight, sources.
5. README: what it is and is not, credit, sources, license note, how to run.

## Screenshot proof requirements

In the PR body link a Claude artifact or other off-repo host (commit no media) with stills and a short clip of: (1) first load, (2) the stage stepper on Consolidation, (3) the cost view with each baseline, (4) the `carry` walk-through mid-animation, (5) the transfer panel on GPT-6.2 Astra, (6) sources. Real content, not loading states.

## Build instructions for the coding session

Build only in `apps/robota-harness-lab/` plus, in the build PR, moving tracking id `2130680115957047485` (slug `robota-harness-lab`) from `proposed` to `built` in `tracking/seen-bookmarks.json`. Branch `demo-robota-harness-lab`, one PR to `main`. Do not create the Vercel project, do not edit the root README Live demos table, do not create a repo, do not touch sibling apps. No secrets. No em dashes or en dashes anywhere you write. Copy nothing from the source repo. In the PR body list any Background number you corrected or dropped after reading the paper. If a link in this PLAN fails to load, use the facts embedded here and stop to report the failed link rather than searching elsewhere or inventing numbers.

## Deferred

- Real call-by-call replays if the authors publish traces under a license.
- RoboWild per-task curves.

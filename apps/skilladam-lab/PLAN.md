# SkillAdam Lab: PLAN

## Goal

Build `apps/skilladam-lab/`, a single-user Next.js + Bun app, live on Vercel. The visitor pastes a small SKILL.md (or picks a sample), and watches an Adam-style optimization loop improve it over several rounds: the skill is tried on a few tasks, problems go into an optimization memory, a volatility-driven edit budget decides how big each revision may be, and a revision is kept only if its score goes up. A recreation of the idea in the SkillAdam paper, not a reproduction of its benchmarks.

Source: bookmark https://x.com/qingke_ai/status/2112744778953859500. Repo https://github.com/ruc-datalab/SkillAdam (MIT, Tencent), paper https://arxiv.org/abs/2609.08944 ("SkillAdam: Stable and Efficient Skill Evolution for Agents", Li, Fan, Liu, Zhang, Fan, Wang, Hou, Weng, Tian, Li).

## Research (checked 2026-12-30)

- Repo: 119 stars, LICENSE file is MIT (copyright Tencent; GitHub API reports NOASSERTION because of the header line), last push 2026-09-26, HEAD `b6c9640`. Bookmark, repo and paper links resolve.
- What it does (README and abstract): give it one SKILL.md and a goal; it tests the skill on relevant tasks, learns from the results, checks proposed edits and only then updates the file. Works inside Codex, Claude Code, Cursor Agent and GitHub Copilot through installers (Python 3.10+).
- Core idea from the abstract: an Adam analogy for discrete skill documents. An optimization memory (like the first moment) records identified problems and outcomes of earlier fixes so good corrections accumulate instead of being overwritten. A volatility-driven edit budget (like the second moment) tracks recent case-level score changes and sets how large the next revision may be.
- MIT allows reuse, but the real tool needs agent CLIs and many model runs. This demo is a fresh TypeScript recreation of the mechanics, written from scratch, with credit to the authors and links to the repo and paper in the README and on the page. No code or images copied. No paper numbers reused.

## What is live and what is scripted

- Live in the browser, every run: the whole loop engine (memory, edit budget, accept or reject, history chart) in TypeScript. The default run is scripted: a sample skill, 6 sample tasks, a rule-based scorer (checklist items the skill text must cover) and canned edit proposals from a seeded generator. Instant, free, reproducible. Labelled SCRIPTED.
- Optional live Claude run (button "Optimize with Claude"): the same engine, but `/api/step` calls Claude for each round to (a) answer the tasks with the current skill as the system prompt, (b) grade the answers against the visitor's checklist, (c) propose one edit within the current edit budget. 4 rounds, 3 tasks, about 30 calls total. Output is JSON only, validated and clamped by the engine. Labelled LIVE CLAUDE. Falls back to the scripted run (labelled so) if the key is missing, rate limited or a call fails.
- Out of scope: the paper's seven benchmarks, multi-agent platform installers, rollouts in real coding agents, long-horizon tasks, accounts, stored runs.

## Single-user MVP

1. Input panel: skill text area (max 4 KB) with 3 samples (code review, commit messages, SQL helper), goal line, checklist editor (up to 6 pass or fail criteria), rounds slider 2 to 6. First paint already shows a finished default run.
2. Engine (`src/lib/engine.ts`, pure, seeded): each round runs the tasks, scores them, extracts problems, consults memory, sets an edit budget, applies one proposed edit (diff over lines), rescores and accepts only if the score does not drop.
3. Optimization memory (`memory.ts`): list of problems with status (open, fixed, regressed) and the edits tried against each; a failed edit is not proposed again.
4. Edit budget (`budget.ts`): exponentially weighted variance of recent per-task score changes; high volatility shrinks the allowed edit size (lines changed), calm history widens it. Plain formula shown in the UI.
5. Round timeline: score line chart (hand-built SVG) with accepted and rejected rounds marked, edit budget bars, and a diff viewer per round (before and after).
6. Memory panel: problems and attempted fixes with open, fixed and regressed chips.
7. Compare: an "Adam-style" run next to a naive run (no memory, fixed edit size) on the same seed, with final score and rounds to reach target.
8. Live panel with LIVE or SCRIPTED badge, model name, call count, elapsed time.
9. Look and feel: lab notebook, paper-grey with a ruled grid, monospaced diffs, one signal color for accepted edits; not the usual left controls plus cards layout.
10. Sources panel: credit and links to the repo and paper, MIT note, and a plain list of what is scripted.

## Acceptance criteria

1. The live URL opens on a finished default run with a score chart, diff per round and memory panel, no key needed.
2. Changing the sample, checklist or rounds and pressing Run gives a new result in under 2 seconds; the same inputs and seed always give the same numbers.
3. A rejected edit never changes the kept skill text; the kept score never goes down across rounds.
4. Tests (bun test): budget shrinks with volatile history and grows with calm history; memory never re-proposes a failed edit; accept or reject rule; determinism by seed.
5. The live Claude run completes on production in under 90 seconds, shows LIVE CLAUDE, and the shared team Anthropic key is linked in Vercel (checked on the live site, not just env). Without the key the page shows SCRIPTED and says so.
6. No key, personal email or em or en dash appears in the code, README or UI. Credit to the authors and the MIT note are on the page and in the README.
7. `bun run build`, lint and tests pass; the Vercel deploy from main works.

## Tasks

1. Scaffold `apps/skilladam-lab/` by mirroring `apps/claude-cost-tuner` (Next.js App Router, Bun, Tailwind, shadcn/ui, `bunfig.toml` with `minimumReleaseAge = 259200` before the first install, `vercel.json`, `.env.example` with `!.env.example` in `.gitignore`).
2. `src/lib/engine.ts`, `memory.ts`, `budget.ts`, `scorer.ts`, `samples.ts`, with `bun test`.
3. UI per the MVP (input, timeline, diffs, memory, compare, live panel, sources).
4. `src/app/api/step/route.ts` and `src/server/claude.ts` (Anthropic SDK, default model `claude-sonnet-5-5`, env `ANTHROPIC_API_KEY`, optional `ANTHROPIC_WORKSPACE_ID`, `ANTHROPIC_MODEL`), JSON-only answers, input size clamps, `max_tokens` cap, per-IP rate limit like the sibling, graceful 503 without a key.
5. README (live vs scripted, how to run, env, credit and MIT note), tracking entry moved to `built`.
6. Vercel: create project with root `apps/skilladam-lab`, ignored build step, link the shared team Anthropic keys, redeploy, confirm live Claude on the site.

## Screenshot proof requirements

Hosted off-repo (commit no media): (1) default run with chart, diff and memory panel, (2) Adam-style versus naive compare, (3) a rejected edit shown in the timeline, (4) the live Claude run result with the LIVE CLAUDE badge. Plus one short video of a run from paste to final score.

## Stack and env

Bun, Next.js App Router, TypeScript, Tailwind, shadcn/ui, `@anthropic-ai/sdk`. Server env (all optional): `ANTHROPIC_API_KEY`, `ANTHROPIC_WORKSPACE_ID`, `ANTHROPIC_MODEL`. Vercel project root `apps/skilladam-lab`.

## Build instructions

Build only in `apps/skilladam-lab/`, plus a `built` entry for bookmark `2112744778953859500` with slug `skilladam-lab` in `tracking/seen-bookmarks.json`. Branch from the build ticket, one PR to `main`. Do not create a GitHub repo, do not edit the root README Live demos table in the build PR, do not touch sibling apps. No em dashes or en dashes anywhere. Copy no code or images from the source repo.

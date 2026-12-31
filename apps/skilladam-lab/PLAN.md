# SkillAdam Lab: PLAN

## Goal

Build `apps/skilladam-lab/`, a single-user Next.js + Bun app, live on Vercel. The visitor picks a weak skill (a vague code review `SKILL.md` is the default) and steps through improvement rounds. Each round shows the score per test task, the optimization memory of past fixes, the edit budget (how many lines this round may change) and the exact lines changed. Beside it, a plain "rewrite the whole skill each round" loop runs on the same tasks, so the visitor sees which one is steadier. Then one short live round runs on the visitor's own pasted skill, on Claude. A recreation of the idea in the SkillAdam paper, not a reproduction of its results.

Source: bookmark https://x.com/qingke_ai/status/2112744778953859500, article https://qingkeai.online/blog/awesome-rsi. Repo https://github.com/ruc-datalab/SkillAdam, paper https://arxiv.org/abs/2609.08944 ("SkillAdam: Stable and Efficient Skill Evolution for Agents", Li, Fan, Liu, Zhang, Fan, Wang, Hou, Weng, Tian, Li).

## Research (checked 2026-12-30)

- Repo: 119 stars, last push 2026-09-26, HEAD `b6c9640`. GitHub `licenseInfo` says "other", but `LICENSE` is the MIT text (Copyright (C) 2026 Tencent) and the README badge says MIT. All four source links return 200.
- `NOTICE` says the distribution adapts parts of SkillOpt (Microsoft, MIT). We copy none of that.
- MIT means we may adapt, but the demo is a fresh TypeScript recreation of the method as the paper abstract describes it. No Python, prompts or images are copied. If any text is ever adapted, `LICENSE-SkillAdam.md` in the app folder keeps the Tencent MIT notice, and the page and README credit the authors and link the repo and paper.
- The method, from the paper abstract: skill documents are discrete and non-differentiable, so the loop borrows two ideas from Adam. (1) An optimization memory (like the first moment) records identified problems and the outcome of earlier fix attempts, so good corrections accumulate instead of being overwritten by one round of feedback. (2) A volatility-driven edit budget (like the second moment) tracks the history-weighted variation of recent per-case score changes and sets how big the next edit may be: steady gains allow bigger edits, noisy gains shrink them. Edits are only kept if they pass validation.
- The real tool needs Python 3.10+, a signed-in Codex, Claude Code, Cursor or Copilot CLI and runs many agent sessions, so it cannot run inside a Vercel request. Our names, formulas and numbers are our own and are labelled as a recreation. We make no claim about the paper's benchmark scores.

## What is live and what is scripted

- SCRIPTED (the default, labelled on the page): the full replay. A fixed weak code review skill, 6 test tasks (short diffs with seeded bugs), 6 rounds for the SkillAdam-style loop and 6 rounds for the "rewrite everything" loop. The per-task scores, memory entries, budgets and line diffs are authored data in the repo, played back through the real recreated mechanics (memory update, volatility and budget formula, line diff, accept or reject gate), so the visitor can step, scrub and see why each edit was allowed or rejected. Instant, free, no key.
- LIVE CLAUDE (button "Run one live round on my skill"): the visitor pastes any `SKILL.md` (clamped to 6,000 characters), picks a goal sentence, and one round runs on Claude: it works 3 built-in review tasks with the skill, a judge scores each against a rubric, a proposer writes edits limited to the budget (default 6 changed lines, from an empty memory), the server applies the edits, checks the line budget in code and re-runs the 3 tasks. The page shows before and after score per task, the proposed memory entries, and the exact line diff. About 9 Claude calls in two requests. If the key is missing, rate limited or a call fails, the page says so and keeps the scripted replay. Never a fake live result.
- Not possible on Vercel and out of scope: the real SkillAdam tool, agent CLI sign-in, the paper's seven benchmarks, long-horizon tasks, multi-round live runs, saving skills, accounts. Not a benchmark.

## Single-user MVP

1. Skill picker: three weak starter skills (code review, commit message writer, bug report triage) plus "paste your own". Only the code review one has the full scripted replay; the other two show the same replay machinery on their own small scripted data (3 rounds each). Keep the data small and say so.
2. Replay stage: a round stepper (Round 0 to 6, play, back, forward). For each round, a task row of 6 score bars (0 to 1) for each loop, a total, and the best total so far.
3. Memory panel (SkillAdam side): a list of "problem" and "fix tried" entries with outcome (kept, reverted, mixed) and the round it was added. Newest first, highlighted when the round used it.
4. Edit budget gauge: volatility value, budget in lines for the next round, and a one line reason ("scores moved steadily, budget up to 8 lines").
5. Diff view: the exact lines changed this round in the skill file, line numbers, added and removed, with accepted or rejected badge from the validation gate.
6. Rewrite-all loop beside it: same tasks, same rounds, the whole skill rewritten each round, same diff view (usually a big diff), same score bars. A summary line compares best total, rounds that regressed and total lines changed.
7. Live panel as above with a visible LIVE CLAUDE or SCRIPTED badge, model name, call count and elapsed time.
8. Look and feel: a lab notebook or version-control review desk, paper background, ink and one red-pencil accent, monospace diffs, not the usual left controls plus cards layout.
9. Sources panel: credit and links to the repo, paper, article and bookmark, the MIT note, what is scripted and what is live, and why the real tool cannot run here.

## Acceptance criteria

1. The live URL opens on the scripted code review replay at round 0 with both loops visible, a SCRIPTED badge and the explanation of the real tool versus this recreation, no key needed.
2. Stepping through rounds 1 to 6 shows per-task scores, memory, budget and a line diff for both loops; the SkillAdam-style loop ends higher and with fewer regressions than the rewrite-all loop, and the summary line states the numbers it computes from the data.
3. Tests (bun test): budget formula (steady gains raise it, noisy gains lower it, clamped to 2..12 lines); memory update (a fix that helped is kept, one that hurt is marked reverted and not repeated); line diff counts added and removed lines exactly; the validation gate rejects an edit over budget and an edit that lowers the total; the live route validates input size and rejects an over-budget proposal in code; replay data is internally consistent (totals equal the mean of task scores).
4. The live round completes on production in under 90 seconds with a pasted skill, shows LIVE CLAUDE, before and after scores and a diff, and the shared team Anthropic key is linked in Vercel (checked on the live site, not just env). Without the key the page shows SCRIPTED and says so.
5. No key, personal email or em or en dash appears in the code, README or UI. Credit to the authors and the MIT note are on the page and in the README.
6. `bun run build`, lint and tests pass; the Vercel deploy from main works.

## Tasks

1. Scaffold `apps/skilladam-lab/` by mirroring `apps/stockagent-market-sim` (Next.js App Router, Bun, Tailwind, shadcn/ui, `bunfig.toml` with `minimumReleaseAge = 259200` before the first install, `vercel.json`, `.env.example` with `!.env.example` in `.gitignore`).
2. `src/lib/budget.ts`, `memory.ts`, `diff.ts`, `gate.ts`, `replay.ts` plus authored data in `src/data/`, with `bun test` as listed.
3. UI per the MVP (picker, stepper, score bars, memory, budget, diff, rewrite-all side, live panel, sources).
4. `src/app/api/round/route.ts` and `src/server/claude.ts` (Anthropic SDK, default model `claude-sonnet-5-5`, env `ANTHROPIC_API_KEY`, optional `ANTHROPIC_WORKSPACE_ID`, `ANTHROPIC_MODEL`), JSON-only answers, input size clamps, `max_tokens` cap, per-IP rate limit like the sibling, graceful 503 without a key.
5. README (live vs scripted, how to run, env, credit and MIT note), tracking entry moved to `built`.
6. Vercel: create project with root `apps/skilladam-lab`, ignored build step, link the shared team Anthropic keys, redeploy, confirm live Claude on the site.

## Screenshot proof requirements

Hosted off-repo (commit no media): (1) round 0 opening view, (2) a mid replay round showing memory, budget and diff, (3) round 6 comparing both loops, (4) the live round result with the LIVE CLAUDE badge. At least one short video of stepping through rounds.

## Stack and env

Bun, Next.js App Router, TypeScript, Tailwind, shadcn/ui, `@anthropic-ai/sdk`. Server env (all optional): `ANTHROPIC_API_KEY`, `ANTHROPIC_WORKSPACE_ID`, `ANTHROPIC_MODEL`. Vercel project root `apps/skilladam-lab`.

## Build instructions

Build only in `apps/skilladam-lab/`, plus a `built` entry in `tracking/seen-bookmarks.json` for bookmark `2112744778953859500`, slug `skilladam-lab`, bookmark URL above. Branch from the build ticket, one PR to `main`. Do not create a GitHub repo, do not edit the root README Live demos table in the build PR, do not touch sibling apps. No em dashes or en dashes anywhere. Fresh code only; if any SkillAdam text is adapted, keep the Tencent MIT notice in `LICENSE-SkillAdam.md` and name it in the README.

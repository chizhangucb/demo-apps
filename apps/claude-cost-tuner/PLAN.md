# Claude Cost Tuner: PLAN

## Goal

Build `apps/claude-cost-tuner/`, a single-user Next.js + Bun app in this repository, deployed later to Vercel production (not in this build PR). A visitor runs the same support-bot conversation two ways, "leaky" and "tuned", and watches a per-turn meter of cache reads, cache writes, uncached input, output, dollar cost and time to reply. The leaky setup keeps missing the prompt cache and over-works; the tuned one hits the cache and stays lean. An effort slider reruns one question at low to max so cost can be compared against the answer, and a prompt-audit panel flags dated anti-patterns in a pasted prompt. Live mode makes real Claude API calls with real `usage` numbers. With no key, a recorded run plays and is labeled as recorded.

Source: bookmark https://x.com/ClaudeDevs/status/2097369738968195513 (ClaudeDevs article "Reducing cost and improving performance with Claude Platform"), skill https://github.com/anthropics/skills/tree/main/skills/claude-api, docs https://platform.claude.com/docs/en/build-with-claude/prompt-caching, https://platform.claude.com/docs/en/build-with-claude/effort, https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics, https://platform.claude.com/docs/en/about-claude/pricing. All returned HTTP 200 on 2026-11-30. GitHub data fetched 2026-11-30 with `gh repo view anthropics/skills`: 202,780 stars, 23,736 forks, last push 2026-11-16. Vendored snapshot commit `e4bb5d960d87126ff3b3a8af1a104b7db67560ba` (2026-11-16). The `claude-api` skill folder is Apache License 2.0 (`LICENSE.txt` vendored at `PLAN-data/claude-api/LICENSE.txt`).

## Background (embedded facts; do not re-research)

From the ClaudeDevs article (read via the bookmark on 2026-11-30):

- Three fixes cut cost without losing performance: maximize prompt cache hit rate, remove prompt anti-patterns when moving to frontier models, calibrate effort.
- Cache facts: the cache is pinned to one model, reads must be byte-exact across the prefix, and it has a TTL (5 minutes by default, counted from request start; 1 hour is an option).
- Cache breakers named: a dynamic timestamp or ID in the system prompt; tool definitions that reorder (tools render at the top of the prompt); changing effort mid-conversation (it renders ahead of content, except on select models); forks whose prefix differs.
- Fixes named: monitor hit rate with cache diagnostics; `defer_loading` for rare tools; system updates as mid-conversation messages; stable content first, growing conversation last; automatic caching; pre-warm with `max_tokens: 0`; 1-hour TTL for long blocking steps.
- Anti-patterns named: verification rituals ("verify twice"), thoroughness and emphasis boosters ("be maximally thorough", "CRITICAL: YOU MUST ALWAYS"), mandatory procedures and scratchpad scaffolds, stale few-shot examples, contradictory rules (refund within policy vs never refund without escalation), dated configuration (manual thinking budgets).
- Anthropic's test: Opus 4.8 to Opus 5 on a customer support benchmark, six legacy prompts with one planted anti-pattern each. Running `/claude-api prompt-audit` cut cost 14.6% and raised accuracy 5.3% on average.
- Effort example: Claude Fable 5 on FrontierCode Diamond scores 11.5% at low for $5.35 per task and 30.9% at max for $19.00 per task.

Pricing (pricing page, fetched 2026-11-30), per million tokens, Claude Sonnet 5.5: base input $2, 5-minute cache write $2.50, 1-hour cache write $4, cache hits $0.10 (0.05x base), output $10. Show this table in the app with its fetch date, and compute cost from the four `usage` meters at these rates. Keep rates in one data file so they are easy to update.

Effort (effort page): set with `output_config.effort`. Levels `low`, `medium`, `high`, `xhigh`, `max`. Claude Sonnet 5.5 supports all five, default `high` on the Claude API. At `xhigh` or `max` use a large `max_tokens`.

Cache diagnostics (cache-diagnostics page): stable on the Claude API, supports `claude-sonnet-5-5`. Include `"diagnostics": {"previous_message_id": null}` on the first request and the previous response `id` after that; the response `diagnostics` object names the first divergence (model, system prompt, tools, or message history), and `null` means no divergence. This answers the pitch's open question: it is an API feature, not Console-only, so the app uses it live. If a call returns an error for the field, fall back to the app's own local prefix diff and say so in the UI.

Minimum cacheable prefix is model-dependent (see vendored `prompt-caching.md`). The shared prefix (system prompt plus tools plus a support knowledge base) must be comfortably above the Sonnet 5.5 minimum; target about 3,000 to 4,000 tokens and verify with `count_tokens`.

Vendored verbatim in `PLAN-data/claude-api/`: `prompt-audit.md` (anti-pattern groups and the keep list) and `prompt-caching.md` (cache rules), with `LICENSE.txt`. These are the rule source for the audit panel and the miss explanations.

## The scenario

A fictional store support bot "Northwind Help" with a small knowledge base (returns, shipping, refunds, warranty), four tools (`lookup_order`, `search_kb`, `issue_refund`, `escalate`) backed by local mock data, and a fixed 5-turn customer conversation (for example a late order that turns into a refund). Same model (`claude-sonnet-5-5`), same conversation for both sides.

- **Leaky** setup: current timestamp and a request id interpolated into the system prompt; tool array shuffled each turn; effort switched between turns; prompt contains "verify twice before responding", "be maximally thorough", a mandatory six-step procedure, and the contradictory refund pair. No `cache_control`.
- **Tuned** setup: same knowledge and tools, static system prompt and stable tool order first, automatic caching on, effort fixed, the anti-patterns removed per `prompt-audit.md`, the date passed as a message after the newest turn if needed.

The leaky prompt is written for this demo from the article's list; say so in the UI ("planted anti-patterns from Anthropic's list, not a customer prompt").

## MVP and acceptance criteria

1. **First load shows a result.** The default view is a completed side-by-side run (recorded if no key, labeled "Recorded run, <date>"), with the meter filled for all 5 turns and totals: total cost, cache hit rate (cache reads over all input), total output tokens, total time. Works with zero secrets.
2. **Live run.** With a key, "Run live" plays both sides turn by turn with real API calls (the server runs the mock tool loop). Each turn row shows the four usage meters, cost at the rates table, latency, number of tool calls, and the cache diagnostics result for that turn in plain words (for example "Miss: system prompt changed (timestamp)"). The tuned side's turns 2 to 5 should show cache reads dominating input; the leaky side should show misses with reasons. The build session must record one real live run and save it as the recorded fixture, with no hand-edited numbers.
3. **Effort slider.** Pick one question (a hard refund-policy case is preset) and run it at each effort level the model accepts. Show per level: output tokens, cost, latency, and the answer text side by side for the visitor to judge. No model-graded "quality score"; say that quality is for the visitor to read. A recorded sweep is shown with no key.
4. **Prompt audit panel.** Paste a prompt (prefilled with the leaky prompt). Two layers: (a) an instant local scan for the article's anti-pattern phrases with highlighted spans, labeled "quick pattern match"; (b) with a key, "Audit with Claude" sends it to Sonnet with the vendored `prompt-audit.md` as the system prompt and renders the findings and the proposed cleaned prompt. Cap input at about 8,000 characters and cap output tokens.
5. **Honesty and provenance.** A sources panel links the bookmark, article facts with the 14.6% / 5.3% figure attributed to Anthropic's test, the skill repo with SHA and star count with date, the docs pages, and the pricing table with its fetch date. The app never claims its own run reproduces Anthropic's benchmark.
6. **Cost guardrails for the live mode.** Server-side key only. Rate-limit live runs (for example one full run per visitor per minute, in-memory is fine), cap `max_tokens` per call, and show the estimated cost before a run.

## MVP outs

- Usage and Cost Admin API reports (needs an admin key no demo has).
- Batch API, compaction, tool search with `defer_loading` beyond a mention in the tips list.
- Accuracy benchmarking or a model-graded judge.
- Other models or a model picker (one model keeps the cache comparison honest).
- Accounts or saved runs.
- Creating the Vercel project, editing the root README Live demos table, creating a repo, or touching sibling apps.

## Stack

- Next.js App Router, React and TypeScript, matching recent sibling apps. Bun for everything. Write `bunfig.toml` with `[install] minimumReleaseAge = 259200` before the first install.
- shadcn/ui for chrome; a simple stacked bar per turn for the meter (Recharts or plain CSS).
- `@anthropic-ai/sdk` in server routes only (`/api/run-turn`, `/api/effort`, `/api/audit`).
- Env, all optional and server-side: `ANTHROPIC_API_KEY`, `ANTHROPIC_WORKSPACE_ID` (only for keys not scoped to one workspace, sent as `anthropic-workspace-id`, same pattern as `apps/claude-code-mods` and `apps/cutaway-lab`), `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`). Commit `.env.example` and add `!.env.example` to the app `.gitignore`.
- Vercel Root Directory `apps/claude-cost-tuner`.

## Tasks

1. Scaffold under `apps/claude-cost-tuner/` only. bunfig first, then install, then shadcn.
2. Data: knowledge base, mock orders, tool schemas, the 5-turn script, leaky and tuned prompt builders, pricing table, vendored skill files with LICENSE.
3. Server routes with the mock tool loop, usage capture, cost calc, diagnostics, rate limit, caps. Unit tests for cost math (all four meters), prompt builders (tuned prefix byte-stable across turns, leaky not), audit pattern scanner, no-key paths.
4. UI: run view with meter and totals, effort slider view, audit panel, sources panel.
5. Record one real live run and one effort sweep into fixtures (if a key is available in the build environment; otherwise say plainly in the PR that fixtures are placeholders and must be recorded after deploy, and label them so in the UI).
6. README: what it is and is not, credit (Anthropic claude-api skill, Apache 2.0, SHA, article, bookmark), how to run, env vars.

## Screenshot proof requirements

In the PR body link a Claude artifact or other off-repo host (commit no media) with stills and a short clip showing: (1) first load with both sides and totals, (2) a turn row on each side with the diagnostics explanation, (3) the effort sweep with answers side by side, (4) the audit panel with highlighted anti-patterns, (5) if a key was available, a live run in progress and its totals, otherwise a plain note that live was not tested. Screenshots must show real content, not loading states.

## Build instructions for the coding session

Build only in `apps/claude-cost-tuner/` plus, in the build PR, moving tracking id `2097369738968195513` (slug `claude-cost-tuner`) from `proposed` to `built` in `tracking/seen-bookmarks.json`. Branch `demo-claude-cost-tuner`, one PR to `main`. Do not create the Vercel project, do not edit the root README Live demos table, do not create a repo, do not touch sibling apps. No secrets in the repo or PR. No em dashes or en dashes anywhere you write (README, PR body, commits, UI copy). Vendored skill files stay verbatim. If a link in this PLAN fails to load, use the facts embedded here and stop to report the failed link rather than searching elsewhere or inventing numbers.

## Deferred

- 1-hour TTL and pre-warm demos with a timer.
- Haiku 5.5 or Opus 5.5 comparison.
- Admin API usage import for a real account.

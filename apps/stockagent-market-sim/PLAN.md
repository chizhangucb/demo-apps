# StockAgent Market Sim: PLAN

## Goal

Build `apps/stockagent-market-sim/`, a single-user Next.js + Bun app, live on Vercel. The visitor picks a mix of traders (conservative, aggressive, balanced, growth-oriented), drops in one news event (for example an interest rate hike), and watches the traders post on a shared forum, trade with each other and move the price. Then the same market replays without the event and the two runs are compared side by side. A recreation of the idea in the StockAgent paper, not a reproduction of its results.

Source: bookmark https://x.com/_zheergen/status/2110323328044974147 (the post EdgarTools came from, item on StockAgent). Repo https://github.com/MingyuJ666/Stockagent, paper https://arxiv.org/abs/2407.18957 ("When AI Meets Finance (StockAgent)", Zhang, Liu, Zhang, Jin, Li, Wang, Hua, Shu, Zhu, Jin and others; ACM TIST).

## Research (checked 2026-12-28)

- Repo: 726 stars, license none (GitHub API `licenseInfo` null, no LICENSE file), last push 2026-06-16, HEAD `e2a9c05`. Links above all return 200.
- No license means no code or images are copied. This demo is a fresh TypeScript recreation of the mechanics (read from the README and the code's structure, then written from scratch), and the README and the page credit the authors and link the repo and paper.
- What the paper's simulator does (from the repo): LLM agents each get a random character from `["Conservative", "Aggressive", "Balanced", "Growth-Oriented"]`; each simulated day has loan planning, several trading sessions where every agent in random order places one buy or sell order (stock, price, amount), exact-price matching of buy and sell orders, a price update from the last deal, an end-of-day forum post by each agent that all agents read the next day, and scripted events (an interest-rate change on fixed days). Running it needs a Python 3.9 environment, PromptCoder and a paid model key, for 30+ days of many agents, which is why it cannot run inside one Vercel request.
- Our model names are our own; none of the paper's numbers or prompts are reused.

## What is live and what is scripted

- Live in the browser, every run: the whole market engine. Seeded agents, the forum, order books and order matching (a call auction each session), price updates, wealth accounting and the with-event versus no-event comparison run in TypeScript in the visitor's browser. The default run is a scripted policy per character (rules plus seeded noise, forum posts from templates), so it is instant, free and reproducible. It is labelled SCRIPTED.
- Optional live Claude run (button "Run a short live market with Claude"): the same engine with 6 traders for 4 days of 2 sessions, in two branches (event, no event) run in parallel. Each session is one call to `/api/decide` that gives Claude the market state, the forum and each trader's character and holdings, and returns every trader's order and forum post as JSON. About 16 calls in all. Orders are validated and clamped by the engine, so a bad model answer cannot break the books. It is labelled LIVE CLAUDE, and the page falls back to the scripted run (labelled so) if the key is missing, rate limited or a call fails.
- Out of scope: the paper's 30+ day, many-agent LLM runs, loans and bankruptcy, multiple stocks, quarterly reports, real market data, accounts, stored runs. Not investment advice.

## Single-user MVP

1. Setup panel: four sliders (conservative, aggressive, balanced, growth-oriented) that always sum to 24 traders, with presets (Balanced crowd, Jumpy crowd, Cautious crowd); event picker (rate hike +1.5 pt, rate cut -1.5 pt, earnings miss, earnings beat, none to compare noise only) and the day it lands (default day 10 of 30); a seed field and Run button. First paint already shows a finished default run (balanced mix, rate hike on day 10).
2. Engine (`src/lib/engine.ts`, pure, seeded with mulberry32): 24 traders with cash and shares; 30 days, 3 sessions a day; each session every trader (random order) places at most one limit order based on belief of fair value, character risk and forum sentiment; a call auction matches the highest bids with the lowest asks at the pair's midpoint, the session price is the last trade (unchanged if none); volume, spread and wealth tracked. Same seed, same per-trader noise in both runs (common random numbers), so the only difference is the event.
3. Event effect: a shock to each trader's belief scaled by character (a rate hike hurts growth names most, conservatives cut risk, aggressives overreact then fade, balanced move little), plus forum posts that carry it to others with a susceptibility per character.
4. Forum: a chronological feed per day, each post tagged with the trader's character and sentiment; the event day is pinned; click a day on the chart to read that day's forum.
5. Compare view: price chart with both runs overlaid (hand-built SVG, event marker, divergence day, max gap in percent), volume bars, and a table of final wealth by character for both runs with the difference. A one-line plain summary generated from the numbers.
6. Live run panel as described above, with a visible LIVE or SCRIPTED badge, model name, call count and elapsed time; the same compare view reads its result.
7. Look and feel: an exchange trading floor / broadsheet ticker board: dark ink background, amber ticker numerals, forum as a pinned bulletin wall, not the usual left controls plus cards layout.
8. Sources panel: credit and links to the repo and paper, the no-license note, and a plain list of what is scripted.

## Acceptance criteria

1. The live URL opens on a finished default run with a two-line price chart, the forum and the comparison table, no key needed.
2. Changing the mix or event and pressing Run produces a new comparison in under 2 seconds in the browser; the same inputs and seed always give the same numbers.
3. With the event set to none, the two runs are identical (max gap 0%); with an event, the runs match until the event day and diverge after it.
4. Matching tests (bun test): a crossing bid and ask trade at the midpoint; no cross means no trade; partial fills; cash and shares are conserved across all traders every session; total shares never change.
5. The live Claude run completes on production in under 90 seconds, shows LIVE CLAUDE, and the shared team Anthropic key is linked in Vercel (checked on the live site, not just env). Without the key the page shows SCRIPTED and says so.
6. No key, personal email or em or en dash appears in the code, README or UI. Credit to the authors and the no-license note are on the page and in the README.
7. `bun run build`, lint and tests pass; the Vercel deploy from main works.

## Tasks

1. Scaffold `apps/stockagent-market-sim/` by mirroring `apps/claude-cost-tuner` (Next.js App Router, Bun, Tailwind, `bunfig.toml` with `minimumReleaseAge = 259200` before the first install, `vercel.json`, `.env.example` with `!.env.example` in `.gitignore`).
2. `src/lib/engine.ts`, `characters.ts`, `forum.ts`, `compare.ts`, with `bun test` for matching, conservation, determinism, event timing.
3. UI per the MVP (setup, board, forum wall, compare, live panel, sources).
4. `src/app/api/decide/route.ts` and `src/server/claude.ts` (Anthropic SDK, default model `claude-sonnet-5-5`, env `ANTHROPIC_API_KEY`, optional `ANTHROPIC_WORKSPACE_ID`, `ANTHROPIC_MODEL`), JSON-only answers, input size clamps, `max_tokens` cap, per-IP rate limit like the sibling, graceful 503 without a key.
5. README (what is live vs scripted, how to run, env, credit and license note), tracking entry moved to `built`.
6. Vercel: create project with root `apps/stockagent-market-sim`, ignored build step, link the shared team Anthropic keys, redeploy, confirm live Claude on the site.

## Screenshot proof requirements

Hosted off-repo (commit no media): (1) default run with the compare chart and forum, (2) a jumpy-crowd rate-hike run with a visible gap, (3) the same inputs with event none showing identical lines, (4) the live Claude run result with the LIVE CLAUDE badge.

## Stack and env

Bun, Next.js App Router, TypeScript, Tailwind, `@anthropic-ai/sdk`. Server env (all optional): `ANTHROPIC_API_KEY`, `ANTHROPIC_WORKSPACE_ID`, `ANTHROPIC_MODEL`. Vercel project root `apps/stockagent-market-sim`.

## Build instructions

Build only in `apps/stockagent-market-sim/`, plus moving bookmark `2110323328044974147` entry for slug `stockagent-market-sim` in `tracking/seen-bookmarks.json` (the EdgarTools entry already holds that id; add a separate `built` entry with the same bookmark URL and slug). Branch from the build ticket, one PR to `main`. Do not create a GitHub repo, do not edit the root README Live demos table in the build PR, do not touch sibling apps. No em dashes or en dashes anywhere. Copy no code or images from the source repo.

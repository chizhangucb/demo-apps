# TradingAgents Debate Room: PLAN

## Goal

Build `apps/tradingagents-debate-room/`, a single-user Next.js + Bun app, live on Vercel. The visitor types a ticker and watches a desk of agents argue it out turn by turn: analysts, a bull and a bear researcher, a trader, three risk debaters and a portfolio manager. It ends in a BUY, HOLD or SELL memo. Not financial advice, labeled on screen.

Source: bookmark https://x.com/heynavtoor/status/2051192535998173601. Repo https://github.com/TauricResearch/TradingAgents. Paper https://arxiv.org/abs/2412.20138 ("TradingAgents: Multi-agents LLM financial trading framework", Xiao, Sun, Luo, Wang).

## Research (checked 2026-12-23)

- Repo: 127,167 stars, Apache-2.0, last push 2026-12-22, latest tag v1.0.3 (HEAD 1d94c9c). Shallow clone read.
- Finding: the repo today is a TypeScript terminal agent (`npm i -g @tauric/tradingagents`, needs a Tauric, Anthropic, OpenAI or other key). Its README lists four specialist agents (Equity Research, Macro Strategy, Quant Research, Risk Analysis) and says it "researches and answers; it does not place trades". The analyst, bull, bear, trader, risk-debater and portfolio-manager desk comes from the paper, which this demo recreates. The demo copies no repo code. It credits the repo (Apache-2.0) and the paper in the UI footer and README.
- The framework needs the user's own provider key, live feeds and a long-running process, so it does not run on Vercel. The demo is a fresh recreation of the desk shape, not the framework.
- Model: `claude-sonnet-5-5` by default, `ANTHROPIC_MODEL` override, same as sibling demos (`apps/claude-cost-tuner/src/server/claude.ts`, `apps/equity-research-desk/src/server/claude.ts`). Same `ANTHROPIC_API_KEY` and `ANTHROPIC_WORKSPACE_ID` as those demos' Vercel projects. No new key.
- Signed tickets: Vercel API routes are separate functions with no shared memory, so a run is authorized by an HMAC-signed ticket (pattern from `apps/claude-cost-tuner/src/lib/rate-limit.ts`).
- Guesses (label them in the UI where relevant): one Sonnet turn of about 150 words finishes in under 10 s so each turn fits a Vercel function; 10 turns per run is a tolerable wait if turns stream in one by one.

## What is live and what is scripted

- Live (needs the key): each desk turn is one Claude call through `POST /api/turn`, authorized by a ticket from `POST /api/start`. Each agent sees only the sample data block plus the transcript so far, and must cite only numbers in the data block. The portfolio manager turn returns structured JSON (rating, one line thesis, three reasons, what would change the call, position size words). Badge LIVE.
- Scripted: market data. A fixed sample set for 5 tickers (AAPL, NVDA, TSLA, KO, SPY) in `data/sample/<TICKER>.json`: last close, 1 month, 3 month and 1 year return, 52 week range, SMA 50 and 200, RSI 14, 30 day annualised volatility, max drawdown over the year, each computed by `scripts/build-sample.ts` from real daily bars (Yahoo chart endpoint, no key), with the fetch date. Shown as "sample as of <date>", never as live prices.
- Scripted: a canned debate per sample ticker (`data/scripted/<TICKER>.json`), written once with the same prompts, replayed turn by turn with the same UI, badge SCRIPTED. Used when no key is set, when a call fails, or when the rate gate says wait.
- Unknown ticker: no data, so no debate. A clear message with the five sample tickers as buttons. The app never invents numbers for a ticker it has no sample for.
- Fundamentals, news and sentiment analysts: no data for them in the sample. They appear on the desk as "no data, abstains" so the desk shape matches the paper without fabricating inputs.
- Out of scope: live prices, trading, accounts, saved history, new keys, backtesting.

## Desk and flow (10 turns)

1. Market Analyst (trend: SMA 50 and 200, RSI, range)
2. Quant Analyst (returns, volatility, drawdown)
3. Bull Researcher (case for, answers the analysts)
4. Bear Researcher (case against, rebuts the bull)
5. Bull rebuttal
6. Trader (proposes BUY, HOLD or SELL with a size)
7. Aggressive risk debater
8. Conservative risk debater
9. Neutral risk debater
10. Portfolio Manager (final memo: rating, thesis, reasons, what would change the call)

## Single-user MVP

1. Ticker form (default `NVDA`) plus 5 quick-picks. Symbols validated against `^[A-Z.\-]{1,10}$` before any lookup.
2. Debate stage: a desk row of agent chips with a status (waiting, speaking, done, abstains), and a transcript where each turn streams in as a message from its agent. Play, Pause and Skip to memo.
3. Data panel: the sample numbers for the ticker with the "as of" date, so every claim in the transcript can be checked against it.
4. Memo card: a BUY, HOLD or SELL stamp, thesis, reasons, what would change the call, and the vote count of the three risk debaters.
5. Badge LIVE or SCRIPTED on every run, with the reason when scripted.
6. Fixed footer: "Not financial advice. Sample data as of <date>. Recreation of the desk in arxiv 2412.20138; TradingAgents is Apache-2.0 by TauricResearch."
7. Look and feel: a trading-floor debate room, dark slate with a green and a red side for bull and bear and one amber accent for the memo, mono figures, a wide transcript and a slim data rail, not a cards grid.

## Acceptance criteria

1. The live URL loads with NVDA, Start runs 10 turns in order and ends in a memo with one of BUY, HOLD, SELL.
2. A second ticker (KO or TSLA) gives a different transcript and data panel.
3. With the key the badge reads LIVE and turns come from Claude; the scripted path (forced with `?mode=scripted`, no key, or a failed call) reads SCRIPTED and never shows a blank page.
4. Signed tickets: a tampered, expired or wrong-IP ticket is rejected with 401; a missing key returns the scripted fallback, not a 500. Unit tested.
5. Every number in the scripted transcripts appears in that ticker's data block (unit test over the canned debates).
6. Unknown ticker gives the message, not a debate.
7. Unit tests (`bun test`): ticket sign and verify, symbol validation, indicator maths (SMA, RSI, volatility, drawdown) on a known series, scripted number check, memo parsing and rating validation.
8. No em or en dashes anywhere; no media committed; "Not financial advice" visible on the main screen.

## Tasks

1. Scaffold `apps/tradingagents-debate-room/` with `bunx create-next-app`, Bun, TypeScript, Tailwind, shadcn/ui; write `bunfig.toml` with `minimumReleaseAge = 259200` before the first install; `@anthropic-ai/sdk` as in siblings.
2. `src/lib/indicators.ts`, `src/lib/ticket.ts` (HMAC ticket, IP bound, 10 min expiry, one start per IP per minute best effort), `src/lib/desk.ts` (roles, order, prompts), `src/lib/symbols.ts`.
3. `scripts/build-sample.ts` writes `data/sample/*.json` from real daily bars; `scripts/build-scripted.ts` writes `data/scripted/*.json` through Claude with the same prompts (needs the key once, locally) and then freezes them.
4. `src/server/claude.ts`, routes `api/start`, `api/turn`, `api/status`.
5. UI: desk row, transcript, data rail, memo card, badge, footer.
6. Tests as above; README (live vs scripted, why the framework does not run on Vercel, credit to TauricResearch and the paper, how to run); `.env.example` with the three variable names, no values.
7. `vercel.json` like siblings; set `ANTHROPIC_API_KEY` and `ANTHROPIC_WORKSPACE_ID` by copying sibling values in Vercel, never echoing them.

## Screenshot proof requirements

Hosted off-repo, commit no media: (1) the desk mid-debate with the transcript and data rail, (2) the finished memo with the LIVE badge, (3) a second ticker finished as SCRIPTED, (4) the unknown ticker message. Plus one short video of a full run.

## Stack and env

- Next.js App Router, TypeScript, Tailwind, shadcn/ui, Bun, `@anthropic-ai/sdk`.
- Env: `ANTHROPIC_API_KEY`, `ANTHROPIC_WORKSPACE_ID`, optional `ANTHROPIC_MODEL`, optional `RUN_TICKET_SECRET` (falls back to a key-derived secret). Zero other secrets.
- Vercel: one project, root directory `apps/tradingagents-debate-room`, framework nextjs, `bun install`, `bun run build`; if the CLI is logged out, import through the Vercel import page in Chrome.

## Deferred

Live market data, fundamentals and news analysts with real feeds, backtests, saved debates, more tickers, a custom ticker through a data API.

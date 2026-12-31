# TradingAgents Debate Room

Type a ticker and watch a desk argue it out: market and quant analysts, a bull and a bear researcher, a trader, three risk debaters and a portfolio manager. It ends in a BUY, HOLD or SELL memo.

**Not financial advice.** This is a demo of a debate format. Nothing here trades, and the data is a small fixed sample.

Inspired by [TradingAgents](https://github.com/TauricResearch/TradingAgents) (TauricResearch, Apache-2.0) and its paper [arxiv 2412.20138](https://arxiv.org/abs/2412.20138). The repo today is a terminal agent that needs its own provider key and live feeds, so it does not run on Vercel. This app is a fresh recreation of the paper's desk shape and copies no repo code. Source bookmark: https://x.com/heynavtoor/status/2051192535998173601.

## Run

```bash
bun install && bun run dev
```

Open http://localhost:3000. Checks: `bun run test`, `bun run lint`, `bun run typecheck`, `bun run build`.

## Live vs scripted

| Piece | Scripted (default, no secrets) | Live (Vercel AI Gateway (OIDC, no API key)) |
| --- | --- | --- |
| Market data | 5 fixed samples (NVDA, AAPL, TSLA, KO, SPY): real daily closes from Yahoo's chart endpoint, indicators computed by `scripts/build-sample.ts`, labelled with the as-of date | Same samples. There are no live prices |
| Debate | A canned debate built by fixed rules from the sample numbers (`src/lib/scripted.ts`), replayed turn by turn | Each seat is one Claude call (`claude-sonnet-5-5`, override with `ANTHROPIC_MODEL`) that sees only the sample and the transcript |
| Memo | Rating from a fixed scorecard | Structured JSON from the portfolio manager seat |

The page shows a LIVE or SCRIPTED badge. Any live failure (no key, rate gate, Claude error) falls back to the scripted desk with the reason shown. `?mode=scripted` forces scripted. Fundamentals, news and sentiment analysts sit on the desk but abstain because the sample has no data for them.

A live run is authorized by an HMAC signed ticket (`POST /api/start`, 10 minutes, bound to the visitor and ticker, one start per visitor per minute) checked by `POST /api/turn`, because Vercel API routes share no memory. Unknown tickers get a message, never invented numbers.

## Env

No API key. `VERCEL_OIDC_TOKEN` (local only), optional `ANTHROPIC_MODEL`, and `RUN_TICKET_SECRET` (required on Vercel). See `.env.example`.

## Refresh the samples

```bash
bun scripts/build-sample.ts && bun scripts/build-scripted.ts
```

Figures are as served by Yahoo on the fetch date; they are not audited.

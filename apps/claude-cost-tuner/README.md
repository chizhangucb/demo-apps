# Claude Cost Tuner

One support-bot conversation run two ways, side by side, with a per-turn meter of cache reads, cache writes, uncached input, output, dollar cost and time to reply.

- **Leaky:** a timestamp and request id in the system prompt, tools shuffled on every request, effort switched between turns, planted anti-patterns ("verify twice", "be maximally thorough", a mandatory six-step procedure, two refund rules that contradict each other), no `cache_control`.
- **Tuned:** the same knowledge base and tools, a static system prompt and stable tool order first, automatic caching on, effort fixed at `low`, anti-patterns removed, and the date passed in the conversation instead of the system prompt.

Each turn row explains the cache result in plain words. Live runs use the API's cache diagnostics (`diagnostics.previous_message_id`). If the API rejects that field, the app falls back to its own local prefix diff and says so.

Also in the app:

- **Effort sweep:** one hard refund-policy question at `low`, `medium`, `high`, `xhigh` and `max`, showing output tokens, cost, latency and the answers side by side. The app does not grade the answers; you read them and decide.
- **Prompt audit:** paste a prompt (it starts with the leaky one). A quick pattern match highlights anti-pattern spans in the browser. With a key, "Audit with Claude" sends the prompt to Sonnet with the vendored `prompt-audit.md` as the system prompt and shows the findings and a proposed cleaned prompt.
- **Sources:** the bookmark, the article facts, the skill repo, the docs pages, and the pricing table with its fetch date.

## What it is not

- It does not reproduce Anthropic's benchmark. The 14.6% cost and 5.3% accuracy figures are from Anthropic's own test, credited in the Sources tab. This app runs one fictional conversation.
- Northwind Outfitters is fictional. The leaky prompt was written for this demo from the article's list of anti-patterns. It is not a customer prompt.
- It uses one model, `claude-sonnet-5-5`, so the cache comparison stays fair. There is no model picker and no accounts.

## Recorded, placeholder and live data

First load shows a finished run from `src/data/fixtures/`. Every view labels where its data came from:

- **Recorded run, date:** a real live run saved with `bun run record`. The numbers are the API's `usage` fields, not edited by hand.
- **Placeholder run, date:** modeled, not measured. Input sizes come from a local estimate of the real prompts (about 4 characters per token). Cache behavior follows the documented rules. Each turn counts as one call with a nominal 250 output tokens. The miss explanations come from a real local diff of the prompts. The build PR shipped placeholders because the build environment had no API key; the current fixtures were recorded with `bun run record` on 2026-11-30 (real `usage` numbers, no hand edits).
- **Live run:** "Run live" plays both sides turn by turn against the API, with the mock tool loop on the server.

## Run

```bash
bun install
bun run dev        # http://localhost:3000
bun run test       # cost math, prompt builders, diagnosis, audit scanner, no-key routes
bun run lint
bun run typecheck
bun run build
bun run record     # needs ANTHROPIC_API_KEY; writes real fixtures
```

## Environment

All variables are optional and stay on the server. Copy `.env.example` to `.env.local`.

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Turns on live mode (run, sweep, audit). Without it the app shows fixtures only. |
| `ANTHROPIC_WORKSPACE_ID` | Only needed for keys that are not scoped to one workspace. Sent as `anthropic-workspace-id`. |
| `ANTHROPIC_MODEL` | Defaults to `claude-sonnet-5-5`. |

Live-mode guardrails: the key is only used on the server. Each visitor gets one full run per minute, one sweep per minute and one audit per 30 seconds (counted in memory). `max_tokens` is capped at 4,000 per call, or 16,000 at `xhigh` and `max`, and each turn makes at most 6 API calls. The estimated cost is shown before a run starts.

Rates live in `src/data/pricing.ts`: Claude Sonnet 5.5, per million tokens. Base input $2, 5-minute cache write $2.50, 1-hour cache write $4, cache read $0.10, output $10. Fetched 2026-11-30 from the pricing page.

Deploy: Vercel with Root Directory `apps/claude-cost-tuner`.

## Credit

- Article "Reducing cost and improving performance with Claude Platform" by ClaudeDevs, via the bookmark https://x.com/ClaudeDevs/status/2097369738968195513
- Anthropic `claude-api` skill, https://github.com/anthropics/skills/tree/main/skills/claude-api, Apache License 2.0. `PLAN-data/claude-api/prompt-audit.md` and `prompt-caching.md` are vendored verbatim from commit `e4bb5d960d87126ff3b3a8af1a104b7db67560ba` (2026-11-16), with `LICENSE.txt`.
- Docs: [prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [effort](https://platform.claude.com/docs/en/build-with-claude/effort), [cache diagnostics](https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics), [pricing](https://platform.claude.com/docs/en/about-claude/pricing).

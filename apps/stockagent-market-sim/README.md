# StockAgent Market Sim

Pick a crowd of traders (conservative, aggressive, balanced, growth-oriented), drop in a news event such as a rate hike, and watch them post on a shared forum, trade with each other and move the price. The same market then replays without the event and the two runs are compared: price lines, shares traded, and final wealth by character.

## What is live and what is scripted

- **Always live in your browser:** the market engine. Seeded traders, a forum, order books and a call auction that matches the best bids against the best asks at the midpoint, price updates, wealth accounting and the with/without comparison. Same inputs and seed always give the same numbers.
- **Scripted by default:** the traders' decisions are rules plus seeded noise per character, and forum posts come from templates. Labelled SCRIPTED on the page. A full multi-day, many-agent LLM run is too slow and costly for one Vercel request.
- **Optional live Claude run:** 6 traders for 4 days of 2 sessions, with and without the news, one `/api/decide` call per session per branch (about 16 calls). Claude returns each trader's order and forum post as JSON; the engine clamps bad orders. Labelled LIVE CLAUDE. Claude is called with the official Anthropic SDK through [Vercel AI Gateway](https://vercel.com/docs/ai-gateway/sdks-and-apis/anthropic-messages-api), signed in with the deployment's [OIDC token](https://vercel.com/docs/ai-gateway/authentication-and-byok/oidc), so there is no API key. Without a token the button is disabled and the scripted run stays.
- **Not here:** loans and bankruptcy, several stocks, quarterly reports, real market data, accounts, stored runs. Not investment advice.

## Run it

```
bun install
bun run dev        # http://localhost:3000
bun run test
bun run build
```

| Env | Purpose |
| --- | --- |
| `VERCEL_OIDC_TOKEN` | Set by Vercel on deployments. Locally: `vercel link`, then `vercel env pull` (the token lasts 12 hours). Optional. |
| `ANTHROPIC_MODEL` | Defaults to `claude-sonnet-5-5`, sent to the gateway as `anthropic/claude-sonnet-5-5`. |

## Credit

An independent recreation of the idea in "When AI Meets Finance (StockAgent): Large Language Model-based Stock Trading in Simulated Real-world Environments" by Chong Zhang, Xinyi Liu, Zhongmou Zhang, Mingyu Jin, Lingyao Li, Zhenting Wang, Wenyue Hua, Dong Shu, Suiyuan Zhu, Xiaobo Jin and others (ACM TIST), https://arxiv.org/abs/2407.18957. Their code is at https://github.com/MingyuJ666/Stockagent. That repo has no license, so this app copies none of its code, prompts or images, and reproduces none of the paper's results. Characters, behaviour numbers and templates here are our own.

Found via https://x.com/_zheergen/status/2110323328044974147.

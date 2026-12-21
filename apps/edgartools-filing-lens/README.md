# Filing Lens

Type a US ticker, read that company's latest 10-K: the income statement, balance sheet and cash flow as tables, a 5-year revenue and net income trend, and a link to the filing on sec.gov.

Built on [edgartools](https://github.com/dgunning/edgartools) (MIT, Dwight Gunning), which parses SEC EDGAR filings in Python. From the bookmark https://x.com/_zheergen/status/2110323328044974147. Plan: [PLAN.md](./PLAN.md).

Not investment advice. The figures come from the filing through a parser, so check the filing for anything that matters.

## What is live and what is not

- Live: every ticker lookup runs edgartools in a Vercel Python function (`api/filing.py`) against SEC EDGAR. The first lookup of a ticker takes a few seconds.
- Fallback: if SEC or the parser fails, the page shows a bundled AAPL result (`data/sample/AAPL.json`) with a SAMPLE badge. It is also what you see for the instant before the first live lookup returns.
- Not covered: 10-Q, 8-K, 13F and insider data (edgartools reads them, this demo only does 10-K), non-US filers (20-F, 40-F), quarterly figures. No accounts, nothing stored, no key.

## How the cache and the SEC limit work

- SEC allows 10 requests per second per IP and wants a User-Agent with a client name and a contact. edgartools throttles its own HTTP calls (we set `EDGAR_RATE_LIMIT_PER_SEC=8`) and `RateLimiter` in `python/lens.py` caps fresh lookups at 8 per second per instance.
- A per-ticker cache (6 hours) lives in each warm function instance, and one in-flight fetch per ticker is shared by concurrent requests.
- Live responses carry `Cache-Control: public, s-maxage=21600, stale-while-revalidate=86400`, so Vercel's CDN serves repeats from any region without calling SEC. That CDN layer is the cache that spans instances; the in-process limiter is per instance and does not coordinate between them.
- Errors and the SAMPLE fallback are sent `no-store`, so a failure is never cached.

## Run it

```
bun install
bun run dev        # needs uv (it fetches edgartools) or PYTHON_BIN pointing at a venv that has it
bun test           # number formatting and the trend-versus-table check
python3 -m unittest discover -s tests
```

`next dev` does not run Python functions. A rewrite sends `/api/filing` to a dev-only route that runs `python/runner.py`.

## Environment

- `EDGAR_IDENTITY` (optional): the SEC User-Agent. Defaults to the generic `Filing Lens Demo filing-lens-demo@example.com`. Set a monitored contact for heavy use. See `.env.example`.

## Deploy

Vercel project with root directory `apps/edgartools-filing-lens`. Python 3.12 (`.python-version`), dependencies in `requirements.txt`. The function bundle is large (pandas and pyarrow come with edgartools); `vercel.json` includes `python/` and `data/` and excludes the rest.

## Credit

edgartools by Dwight Gunning, MIT licensed: https://github.com/dgunning/edgartools. This demo uses it as a dependency and copies none of its code.

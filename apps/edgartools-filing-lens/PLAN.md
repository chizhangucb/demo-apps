# Edgartools Filing Lens: PLAN

## Goal

Build `apps/edgartools-filing-lens/`, a single-user Next.js + Bun app with a Python serverless function, live on Vercel. The visitor types a US ticker and gets that company's latest 10-K as three tables (income statement, balance sheet, cash flow), a 5-year revenue and net income trend, and a link to the filing on sec.gov. The data comes from the real SEC EDGAR filing, parsed by [edgartools](https://github.com/dgunning/edgartools) (MIT, Dwight Gunning) running in a Vercel Python function. It is not a stock-picking tool and gives no investment advice.

Source: bookmark https://x.com/_zheergen/status/2110323328044974147 (a list of six open-source stock research projects; item 1 is EdgarTools, "reads 10-K, 10-Q, 8-K, 13F"). Repo https://github.com/dgunning/edgartools, docs https://edgartools.readthedocs.io.

## Research (checked 2026-12-21)

- Repo: ~2,988 stars, license MIT (LICENSE.txt at the repo root; the GitHub API reports none, the file is MIT), HEAD `35d5e12`, last push 2026-12-21. PyPI `edgartools` 6.7.0, Python >= 3.11.
- Tested locally with `uv` and Python 3.12 against SEC on 2026-12-21: `Company("AAPL").get_filings(form="10-K").latest()` returned the 10-K filed 2026-11-03, accession `0000320193-26-000026`, filing URL `https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/aapl-20260926.htm`. `filing.obj().financials` gave `income_statement()`, `balance_sheet()` and `cash_flow_statement()` (note the underscore name), each with `to_dataframe()`. `Company("MSFT").income_statement(periods=6, annual=True)` returned six fiscal-year columns (`FY 2026` back to `FY 2021`) from XBRL company facts, which is the source for the 5-year trend. A 10-K itself carries only 3 years of income statement and 2 of balance sheet.
- Dependencies: pandas, pyarrow, lxml, numpy, httpx2, pydantic and more. Installed size is ~261 MB (pyarrow ~130 MB, pandas ~44 MB). `edgar` imports pyarrow at load time, so it cannot be dropped. This is near Vercel's Python function size limit, so the first deploy checks it and the fallback is below.
- SEC fair access: at most 10 requests per second per IP, and a `User-Agent` that names the client and a contact. edgartools reads it from `set_identity(...)` or the `EDGAR_IDENTITY` env var. sec.gov answers browsers with 403 for some pages but the Archives filing URLs resolve.
- A null or missing license rule does not apply here: MIT. The demo calls the library as a dependency and copies none of its code, so the README only credits it and links the license.

## What is live and what is not

- Live: every ticker lookup calls SEC through edgartools in the Python function. The first request for a ticker is slow (several seconds, the parse is heavy); later ones are served from the cache.
- Bundled sample: one cached AAPL result (`data/sample/AAPL.json`, produced by the same function, with its fetch time) is shown, labelled SAMPLE, when SEC or edgartools fails or the function times out. The page never shows a blank state.
- Out of scope: 10-Q, 8-K, 13F and insider data (edgartools does them; this demo does only the 10-K), non-US issuers (20-F, 40-F), quarterly figures, XBRL custom-line drilldown, PDF export, accounts, stored history, any key. Zero secrets.

## Single-user MVP

1. Ticker form with a default (`AAPL`) loaded on first paint, plus 4 quick-pick tickers (for example MSFT, NVDA, KO, JPM) and a clear error for an unknown ticker or a company with no 10-K.
2. Result header: company name, ticker, CIK, form, period end, filing date, accession number, a LIVE or SAMPLE badge, the fetch time and "cached" or "fresh" for this response.
3. `Open this filing on sec.gov` link: the filing's primary document URL, plus the filing index link. Both must be https://www.sec.gov/Archives/... links and be checked to resolve (HTTP 200) in the live test.
4. Three statement tables (tabs or stacked sections): income statement, balance sheet, cash flow. Rows indent by level, abstract rows are headings, values shown in USD millions with one decimal (per-share rows keep their own unit), one column per period the 10-K reports. Numbers right-aligned in a monospace figure style; negatives in parentheses.
5. 5-year trend: revenue and net income as a bar or line chart (hand-built SVG, no chart library needed) for the last 5 fiscal years, with the values labelled, a "net margin" line or label per year, and the source tag "SEC XBRL company facts via edgartools". If fewer than 5 years exist, show what exists and say so.
6. Cache and rate limiting (in the Python function): per-ticker cache keyed by ticker, TTL 6 hours, both in memory and as a CDN header (`Cache-Control: public, s-maxage=21600, stale-while-revalidate=86400`), so repeat visitors never touch SEC. A global limiter keeps outbound SEC calls at or below 8 per second. A request for a ticker that is already being fetched waits for the first fetch instead of starting a second one. The response says whether it was a cache hit.
7. SEC identity: `set_identity` from env `EDGAR_IDENTITY`, default `Filing Lens Demo filing-lens-demo@example.com`, a generic client name. It never holds a personal email. The README says to set a real contact for production use.
8. Writable-disk gotcha: Vercel's filesystem is read-only except `/tmp`, so set `EDGAR_LOCAL_DATA_DIR=/tmp/edgar` before importing `edgar`.
9. Look and feel: a financial-filing reading room: paper-and-ink palette, serif headings, tabular monospace figures, sharp rules, a calm layout where the trend chart and the filing link are above the fold on desktop with the income statement starting right below. Not the usual left-controls-plus-cards layout.
10. Plain-language line explaining what edgartools does and the "Not investment advice, data from SEC filings, may contain parse errors, check the filing" disclaimer.

## Acceptance criteria

1. The live URL loads and, with the default AAPL, shows all of: three statement tables with real numbers, the 5-year trend chart, and the sec.gov filing link.
2. Typing `MSFT` (and one non-December-year-end company such as `NVDA`) returns that company's own latest 10-K with its own period end, within 30 seconds the first time and under 2 seconds on a repeat (cache hit shown).
3. The trend revenue and net income for the latest fiscal year equal the 10-K income statement table's revenue and net income for the same period (the test asserts this for AAPL from the sample data).
4. A bad ticker (`ZZZZZZ`) shows a clear error, not a crash; a forced SEC failure shows the SAMPLE-labelled fallback.
5. Two quick requests for the same ticker cause one SEC fetch (unit test with a fake fetcher), and the limiter never exceeds 8 calls in any one second (unit test with a fake clock).
6. The filing link is a https://www.sec.gov/Archives/ URL that returns 200.
7. No key is needed, no personal email appears in the code, the User-Agent or the README, and no em or en dashes appear anywhere.
8. The Vercel deployment from main works with the Python function inside the size limit.

## Tasks

1. Scaffold `apps/edgartools-filing-lens/` with Bun, Next.js App Router, TypeScript, Tailwind, shadcn as needed; write `bunfig.toml` with `minimumReleaseAge = 259200` before the first install. Mirror `apps/equity-research-desk` for the Next plus Python function layout (`api/*.py`, `python/`, `vercel.json` with `includeFiles` and a `maxDuration`).
2. `python/lens.py`: `fetch_filing(ticker)` (edgartools: latest 10-K, three statements, 5-year facts), JSON shaping, the cache with in-flight de-duplication and the 8 per second limiter, the identity and `/tmp` setup. `api/filing.py`: the Vercel handler for `GET /api/filing?ticker=` with the cache headers and the sample fallback. `requirements.txt`: `edgartools`, pinned.
3. Local dev: a Next route that spawns `python/runner.py`, used by a rewrite only in `next dev`, so `bun run dev` works with `uv`/`python3`.
4. `scripts/build-sample.ts` or `python/build_sample.py`: write `data/sample/AAPL.json` from a real fetch.
5. UI per the MVP (components for the header, statement table, trend chart, filing link, states).
6. Tests: `python3 -m unittest` for the cache, limiter, shaping (fixtures from the sample) and error cases; `bun test` for number formatting and the trend-versus-table agreement.
7. README: what is live and what is a fallback, how the cache works, env `EDGAR_IDENTITY`, the disclaimer, credit to edgartools (MIT, Dwight Gunning) and the bookmark, how to run. Commit `.env.example` with `!.env.example` in the app `.gitignore`.
8. If the Python bundle goes over the Vercel size limit on first deploy: set `excludeFiles` for tests, docs and `__pycache__` in `vercel.json`, then pin the lightest pandas and pyarrow wheels; as the last resort ship the trend and statements from a precomputed cache for a fixed set of about 25 big tickers refreshed by a build-time script, say so on the page, and keep live fetch for the rest if it fits.

## Screenshot proof requirements

Hosted off-repo (commit no media), real content, not a loading state: (1) default AAPL result with the chart and filing link above the fold, (2) the income statement table, balance sheet and cash flow, (3) a second ticker (MSFT or NVDA) with a different period end, (4) the cache hit state and the bad-ticker error.

## Stack and env

Bun, Next.js App Router, TypeScript, Tailwind. Python 3.12 function on Vercel (`edgartools`). Vercel project root directory `apps/edgartools-filing-lens`. Optional env `EDGAR_IDENTITY`. Zero secrets.

## Build instructions

Build only in `apps/edgartools-filing-lens/`, plus moving the bookmark `2110323328044974147` (slug `edgartools-filing-lens`) to `built` in `tracking/seen-bookmarks.json`. Branch from the build ticket, one PR to `main`. Do not create a GitHub repo, do not edit the root README Live demos table in the build PR (a separate commit adds the row after deploy), do not touch sibling apps. No em dashes or en dashes anywhere you write. If a link fails, use this PLAN.

# Riskfolio Frontier: PLAN

## Goal

Build `apps/riskfolio-frontier/`, a single-user Next.js + Bun app with a Python serverless function, live on Vercel. The visitor picks 5 to 8 tickers from a preset list, a risk measure (variance, CVaR, max drawdown) and an objective (min risk, max Sharpe). The app draws the efficient frontier, a weights bar chart, and marks the chosen portfolio on both. The optimization runs live in a Vercel Python function. Not investment advice, labeled on screen.

Source: bookmark https://x.com/heynavtoor/status/2051192535998173601. Repo https://github.com/dcajasn/Riskfolio-Lib (BSD-3-Clause).

## Research (checked 2026-12-24)

- Repo: 4,693 stars, BSD-3-Clause (LICENSE.txt), last push 2026-12-24, HEAD `c710501`. Shallow clone read. Riskfolio-Lib is "Portfolio Optimization and Quantitative Strategic Asset Allocation in Python": mean-variance, CVaR, max drawdown (and many more) models built on cvxpy.
- Size test (uv, Python 3.12, 2026-12-24): `pip install riskfolio-lib` installs 605 MB (llvmlite 128, scipy 71, pandas 45, statsmodels 43, plotly 38, sklearn 34, astropy 26, matplotlib 24). That is over Vercel's Python function limit, so the full library cannot run in the function. `cvxpy` + `numpy` + `scipy` + `clarabel` installs 118 MB, which fits.
- Decision: the live function is a small cvxpy module (`python/frontier.py`) that restates three of Riskfolio's convex models (MV, CVaR, MDD) with Clarabel. It copies no Riskfolio code. The real Riskfolio-Lib runs offline in `scripts/parity.py` (uv, not deployed) on the same snapshot, and a fixture of its weights (`data/parity.json`) is checked by a test against the function's weights. The UI says this in one line: "Solved live with cvxpy (the solver stack Riskfolio-Lib is built on). Checked offline against Riskfolio-Lib <version>; the full library is 605 MB, too big for a Vercel function."
- Fallback if the function exceeds the size limit on deploy or fails at runtime: frontiers precomputed offline by the same module for the default selection (all 3 measures and 2 objectives), served from `data/precomputed.json` with a SCRIPTED badge and the reason on screen.
- Guesses (label them in the UI where relevant): a 5 to 8 asset solve of 25 frontier points on 3 years of daily data finishes in under 10 s on Vercel; Clarabel solves each point in tens of milliseconds.

## What is live and what is scripted

- Live: every Optimize press calls `POST /api/optimize` (Python, cvxpy). It returns the frontier points (risk, return, weights per point), the min-risk portfolio, the max-Sharpe portfolio and the chosen one. Badge LIVE.
- Scripted: prices. A bundled snapshot `data/prices.json` of daily adjusted closes for 12 presets (AAPL, MSFT, NVDA, AMZN, JPM, XOM, JNJ, KO, GLD, TLT, VNQ, EEM), about 3 years, built once by `scripts/build-prices.ts` from the Yahoo chart endpoint (no key), with its fetch date. Shown as "prices snapshot as of <date>", never as live prices.
- Scripted: the fallback above, badge SCRIPTED, only for the default selection.
- Out of scope: live prices, other risk measures, constraints beyond long-only and fully invested, backtesting, accounts, saved history, any key. Zero secrets.

## Model (all long-only, weights sum to 1)

- Inputs: daily simple returns from the snapshot, annualized mean return (mean times 252), risk-free rate 0 (Riskfolio's default), stated on screen.
- Variance: minimise w'Sw, x-axis annualized volatility (sqrt(w'Sw) times sqrt(252)).
- CVaR: 95% CVaR of daily losses by the Rockafellar-Uryasev LP, x-axis daily CVaR in percent.
- Max drawdown: Riskfolio's uncompounded form (cumulative arithmetic returns, LP with a running peak), x-axis max drawdown in percent.
- Frontier: 25 target returns from the min-risk portfolio's return to the best single asset's return, min risk at each.
- Min risk: the frontier's left end. Max Sharpe: Charnes-Cooper (scale variables y = k w, constraint mu'y = 1, minimise risk of y), Sharpe = return over the chosen risk measure.
- Chosen portfolio: min risk or max Sharpe per the objective, drawn as a ring on the frontier and as the weights bar chart; both extremes also marked lightly.

## Single-user MVP

1. Ticker chips (12 presets, multi-select), enforced 5 to 8 with the count shown. Default AAPL, MSFT, JPM, XOM, GLD, TLT.
2. Risk measure segmented control (variance, CVaR, max drawdown), objective control (min risk, max Sharpe), Optimize button.
3. Frontier chart (hand-built SVG): points joined by a line, each selected asset plotted as a dot with its ticker, the chosen portfolio ringed and labelled, axes labelled with the measure's unit.
4. Weights bar chart for the chosen portfolio, plus a stats row: return, risk, Sharpe, with the "as of" prices date.
5. Badge LIVE or SCRIPTED with the reason, and the Riskfolio line and "Not investment advice" in a fixed footer.
6. Errors: fewer than 5 or more than 8 tickers is blocked in the UI and rejected with 400 by the function; a solver failure shows the SCRIPTED fallback, never a blank page.
7. Look and feel: a quant research desk: warm paper background, ink text, one accent for the chosen portfolio, mono figures, the frontier wide on the left and the weights on the right. Not a cards grid.

## Acceptance criteria

1. The live URL loads with the default selection, and Optimize returns a frontier and a chosen portfolio with weights summing to 1 (within 1e-6) in under 15 seconds.
2. Changing the measure or objective changes the frontier or the chosen portfolio.
3. Max Sharpe has Sharpe at least as high as every frontier point; min risk has risk at most every frontier point (unit tests, each measure).
4. Parity: function weights match Riskfolio-Lib's weights from `data/parity.json` within a documented tolerance for MV and CVaR (min risk and max Sharpe) on the default selection; MDD tolerance documented separately.
5. 4 tickers, 9 tickers or an unknown ticker gets a 400 with a clear message.
6. Forced failure (`?mode=scripted`) shows the SCRIPTED fallback with the reason, never a blank page.
7. Python tests (`python3 -m unittest`) and `bun test` pass; no key needed; no em or en dashes anywhere; no media committed.
8. The deployment from main works with the Python function inside the size limit.

## Tasks

1. Scaffold with Bun, Next.js App Router, TypeScript, Tailwind, shadcn as needed; write `bunfig.toml` with `minimumReleaseAge = 259200` before the first install. Mirror `apps/edgartools-filing-lens` for the Next plus Python function layout (`api/*.py`, `python/`, `vercel.json` with `includeFiles`, a dev-only route that spawns the Python runner).
2. `scripts/build-prices.ts`: snapshot prices for the 12 presets. `data/prices.json`.
3. `python/frontier.py`: returns, the three models, frontier, min risk, max Sharpe. `api/optimize.py`: handler with input validation and the CDN-safe no-store header. `requirements.txt`: `cvxpy-base`, `clarabel`, `numpy`, `scipy`, pinned (the smallest set that imports; check size).
4. `scripts/parity.py` (uv, riskfolio-lib) writes `data/parity.json`; `scripts/precompute.py` writes `data/precomputed.json`.
5. UI: selector, controls, frontier SVG, weights chart, stats, badge, footer.
6. Tests: model properties, parity, validation, selection rules; README with the credit and the size finding.

## Deferred

More measures (CVaR at other levels, tail gap, ulcer index), group constraints, risk parity, black-litterman, any live price feed.

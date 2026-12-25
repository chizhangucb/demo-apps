# Frontier Desk

Pick 5 to 8 tickers from 12 presets, a risk measure (variance, CVaR, max drawdown) and an objective (min risk, max Sharpe). The app draws the long-only efficient frontier, marks the portfolio it picks, and shows that portfolio's weights.

Inspired by [Riskfolio-Lib](https://github.com/dcajasn/Riskfolio-Lib) (BSD-3-Clause, Dany Cajas), from the bookmark https://x.com/heynavtoor/status/2051192535998173601. Plan: `PLAN.md`.

Not investment advice. Prices are a bundled snapshot, not live quotes.

## What is live and what is scripted

- Live: every Optimize press calls a Vercel Python function (`api/optimize.py`) that solves the frontier with cvxpy and the Clarabel solver. Badge LIVE.
- Scripted: prices. `data/prices.json` is a snapshot of daily adjusted closes (Yahoo chart endpoint, no key), shown with its "as of" date.
- Scripted fallback: if the function fails, the page shows frontiers precomputed offline for the default selection (`data/precomputed.json`), says why, and resets your picks to the default. Badge SCRIPTED. Force it with `?mode=scripted`.
- No key, no accounts, nothing stored.

## Why not run Riskfolio-Lib itself

`pip install riskfolio-lib` is 605 MB on disk (llvmlite 128, scipy 71, pandas 45, statsmodels 43, plotly 38, scikit-learn 34, astropy 26, matplotlib 24), far over a Vercel function's limit. `cvxpy-base` + Clarabel + numpy + scipy is about 105 MB and fits. So `python/frontier.py` restates three of Riskfolio's convex models (MV, CVaR, MDD) and copies none of its code. `scripts/parity.py` runs the real library offline on the same snapshot into `data/parity.json`, and a test checks that the function's min-risk and max-Sharpe weights match it (within 0.01 for variance, 0.02 for CVaR, 0.03 for max drawdown).

## Model

Long-only, fully invested, risk-free rate 0, daily simple returns, mean return annualized (x252).

- Variance: minimise the standard deviation, shown as annualized volatility.
- CVaR: 95% CVaR of daily losses (Rockafellar-Uryasev), shown as daily loss in percent.
- Max drawdown: on uncompounded cumulative returns, as in Riskfolio, shown in percent over the whole sample.
- Frontier: 25 target returns between the min-risk portfolio and the best single asset, lowest risk at each.
- Max Sharpe: Charnes-Cooper transform, so the same solver handles every measure. For CVaR and max drawdown the ratio is return over that risk measure.

## Run it

```
bun install
bun run dev        # needs uv (it fetches the solver) or PYTHON_BIN pointing at a venv with requirements.txt
bun test
uv run --python 3.12 --with-requirements requirements.txt python -m unittest discover -s tests
```

`next dev` does not run Python functions. A rewrite sends `/api/optimize` to a dev-only route that runs `python/runner.py`.

## Refresh the data

```
bun scripts/build-prices.ts
uv run --python 3.12 --with riskfolio-lib python scripts/parity.py
uv run --python 3.12 --with-requirements requirements.txt python scripts/precompute.py
```

## Deploy

Vercel project with root directory `apps/riskfolio-frontier`. Python 3.12 (`.python-version`), dependencies in `requirements.txt`, function config in `vercel.json`.

Live demo: deployed from main on Vercel (root apps/riskfolio-frontier).

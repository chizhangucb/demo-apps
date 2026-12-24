# riskfolio-frontier

Pick 5 to 8 tickers, a risk measure and an objective; get the efficient frontier and weights. See `PLAN.md` (the plan this was built from) and `README.md`.

- Bun for the app: `bun install && bun run dev`, `bun test`, `bun run lint`, `bun run typecheck`. Python tests: `uv run --python 3.12 --with-requirements requirements.txt python -m unittest discover -s tests` (without the solver the optimizer tests skip).
- This is Next.js 16 with breaking changes from older versions. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code. `agentRules: false` in `next.config.ts` stops `next dev` from rewriting this file.
- On Vercel `/api/optimize` is the Python function `api/optimize.py`. `next dev` does not run Python functions: a rewrite sends it to `src/app/api/local-optimize/route.ts`, which spawns `python/runner.py` (dev only, 404 elsewhere). Set `PYTHON_BIN` to a venv with `requirements.txt` to skip `uv`.
- All model logic lives in `python/frontier.py` (cvxpy + Clarabel). It restates Riskfolio's MV, CVaR and MDD models and copies no Riskfolio code: the full library is 605 MB, too big for a Vercel function.
- Parity: `uv run --python 3.12 --with riskfolio-lib python scripts/parity.py` rewrites `data/parity.json` from the real library; a test compares the function's weights to it.
- Data: `bun scripts/build-prices.ts` rewrites `data/prices.json` (snapshot); then rerun `scripts/parity.py` and `scripts/precompute.py` (the SCRIPTED fallback).
- No keys. No em dashes or en dashes in any file or UI copy.

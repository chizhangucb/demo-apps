# edgartools-filing-lens

Type a US ticker, get the latest 10-K statements, a 5-year trend and the sec.gov link. See `PLAN.md` (the plan this was built from) and `README.md`.

- Bun for the app: `bun install && bun run dev`, `bun test`, `bun run lint`, `bun run typecheck`. Python tests: `python3 -m unittest discover -s tests` (two shaping tests skip without pandas; run them with `uv run --python 3.12 --with edgartools==6.7.0 python -m unittest discover -s tests`).
- This is Next.js 16 with breaking changes from older versions. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code. `agentRules: false` in `next.config.ts` stops `next dev` from rewriting this file.
- On Vercel `/api/filing` is the Python function `api/filing.py`. `next dev` does not run Python functions: a rewrite sends `/api/filing` to `src/app/api/local-filing/route.ts`, which spawns `python/runner.py` (dev only, 404 elsewhere).
- All lookup logic lives in `python/lens.py`. `edgar` is imported late, so the pure helpers test without it.
- SEC rules: at most 10 requests per second and a User-Agent with a client name and a contact. Keep `EDGAR_IDENTITY` generic; never put a personal email in code, docs or env examples.
- Vercel's disk is read-only except `/tmp`: `EDGAR_LOCAL_DATA_DIR=/tmp/edgar` is set in `lens.py` before `edgar` loads.
- The SAMPLE fallback (`data/sample/AAPL.json`) must keep working with zero secrets. Rebuild it with a real `fetch_live("AAPL")` and keep the shape.
- No em dashes or en dashes in any file or UI copy.

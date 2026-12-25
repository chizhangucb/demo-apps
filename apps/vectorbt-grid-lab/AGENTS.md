# vectorbt-grid-lab

Client-only Vite + React + TypeScript demo. See `PLAN.md` and `README.md`.

- Bun: `bun install && bun run dev`, `bun test`, `bun run lint`, `bun run build`.
- Engine is `src/lib/backtest.ts` (single pair) and `src/lib/sweep.ts` (grid); the sweep must always equal the single-pair backtest (tested).
- Prices: `data/prices.json` snapshot from `bun scripts/build-prices.ts`. No runtime fetch, no keys.
- Copy no vectorbt code (Commons Clause). No em or en dashes in any file or UI copy.

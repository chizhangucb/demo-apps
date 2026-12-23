# tradingagents-debate-room

A desk of analyst, bull, bear and risk agents debates a sample ticker into a BUY, HOLD or SELL memo. See `PLAN.md` and `README.md`.

- Bun for everything: `bun install && bun run dev`, `bun run test`, `bun run lint`, `bun run typecheck`, `bun run build`.
- This is Next.js 16. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code.
- Desk order, prompts and memo schema: `src/lib/desk.ts`. Live Claude calls: `src/server/claude.ts`. Tickets: `src/lib/ticket.ts`.
- `data/sample/*.json` is written only by `scripts/build-sample.ts`; `data/scripted/*.json` only by `scripts/build-scripted.ts`. Never hand-edit.
- The scripted desk never uses a model. Every number in it must be in the ticker's sample (a test enforces it).
- Never add numbers for tickers with no sample. No em dashes or en dashes in UI copy, docs or comments.

# stockagent-market-sim

A simulated stock market where a crowd of traders reacts to news, then replays without it. See `PLAN.md` and `README.md`.

- Bun for everything: `bun install && bun run dev`, `bun run test`, `bun run lint`, `bun run typecheck`, `bun run build`.
- This is Next.js 16. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code. `agentRules: false` in `next.config.ts` stops `next dev` from rewriting this file.
- The engine (`src/lib/engine.ts`) is pure and seeded. Every random draw is keyed by (seed, day, session, trader) so the with-event and no-event runs differ only by the event. Keep it that way: a test enforces it.
- Characters, shocks and forum templates live in `src/lib/characters.ts`. All numbers are our own.
- The only server code is `src/server/claude.ts` and `src/app/api/decide`. It is stateless (Vercel functions do not share memory); input is clamped in `src/lib/validate.ts`.
- The source repo (MingyuJ666/Stockagent) has no license. Copy nothing from it.
- No em dashes or en dashes in UI copy, docs or comments.

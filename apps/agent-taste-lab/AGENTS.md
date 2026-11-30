# agent-taste-lab

Side-by-side motion demo: "default agent" recipes vs Emil Kowalski's skills recipes for five UI moments, plus an optional live Sonnet review. See `PLAN.md` (the plan this was built from) and `README.md`.

- Bun for everything: `bun install && bun run dev`, `bun test`, `bun run lint`, `bun run typecheck`, `bun run build`.
- This is Next.js 16. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code. `agentRules: false` in `next.config.ts` stops `next dev` from rewriting this file.
- The recipe strings in `src/lib/moments.ts` are the exact CSS that runs (`src/lib/recipe.ts` scopes them). Layout lives in `src/app/stage.css`; motion lives only in the recipes.
- `src/skills/emil/` is Emil's text, vendored verbatim with its MIT LICENSE. Never edit it.
- `/api/review` logic is in `src/lib/review.ts` (pure, tested in `tests/review.test.ts`); the SDK call is `src/server/claude.ts`.
- No em dashes or en dashes in authored UI copy, docs or comments.

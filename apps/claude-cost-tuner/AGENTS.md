# claude-cost-tuner

Leaky vs tuned prompt caching on the Claude API, with an effort sweep and a prompt audit panel. See `PLAN.md` (the plan this was built from) and `README.md`.

- Bun for everything: `bun install && bun run dev`, `bun run test`, `bun run lint`, `bun run typecheck`, `bun run build`.
- This is Next.js 16. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code. `agentRules: false` in `next.config.ts` stops `next dev` from rewriting this file.
- Rates live only in `src/data/pricing.ts`. Prompt builders are in `src/lib/prompts.ts`: the tuned prefix must stay byte-stable across turns, and a test enforces it.
- The SDK calls are in `src/server/claude.ts`. Routes are thin wrappers around it.
- `PLAN-data/claude-api/` is Anthropic's text, vendored verbatim under Apache 2.0. Never edit it. `/api/audit` reads `prompt-audit.md` at runtime.
- Fixtures in `src/data/fixtures/` are written only by `scripts/record.ts` (real) or `scripts/make-placeholder.ts` (labeled placeholder). Never hand-edit the numbers.
- No em dashes or en dashes in authored UI copy, docs or comments.

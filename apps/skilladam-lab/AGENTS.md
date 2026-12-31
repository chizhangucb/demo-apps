# skilladam-lab

Step-through replay of skill improvement rounds next to a rewrite-everything loop, plus one live Claude round. See `PLAN.md` and `README.md`.

- Bun for everything: `bun install && bun run dev`, `bun run test`, `bun run lint`, `bun run build`.
- This is Next.js 16. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code. `agentRules: false` in `next.config.ts` stops `next dev` from rewriting this file.
- Replay data (`src/data/scenarios.ts`) is authored and labelled SCRIPTED. Mechanics in `src/lib/` (diff, budget, gate, memory, replay) are pure and tested; keep the data consistent (a test checks it).
- Server code: `src/server/claude.ts`, `src/server/round.ts`, `src/app/api/round`. Stateless; input clamped in `src/lib/validate.ts`; the edit size check is in code, never trusted from the model.
- Source repo ruc-datalab/SkillAdam is MIT (Tencent). Copy no code; credit the authors.
- No em dashes or en dashes in UI copy, docs or comments.

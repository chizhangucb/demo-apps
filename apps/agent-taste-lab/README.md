# Agent Taste Lab

Pick a common UI moment (modal, dropdown, toast stack, list entrance, button press) and watch two versions of the same component play side by side:

- **Default agent**: typical agent output, reconstructed by hand from the mistakes listed in the "Aggressive Escalation Triggers" of Emil Kowalski's `review-animations` skill. It is not a recorded agent run.
- **With Emil's skills**: the same markup with a recipe that follows the exact values in `review-animations` and its `STANDARDS.md`.

Each moment has Replay, Slow motion (4x) and a reduced-motion preview, and a fix list (Before, After, Why, cited rule). The recipe text shown under each stage is the exact CSS that runs.

An optional panel sends pasted CSS or JSX to Claude Sonnet with `review-animations/SKILL.md` and `STANDARDS.md` as the system prompt and renders the Before / After / Why table and the Block or Approve verdict. With no key it shows a clearly labeled, hand-written sample review instead.

## What it is not

It does not run Claude Code or install the skills at runtime, does not record real agent outputs, and covers only motion (not the other skills in the pack).

## Run

```sh
bun install
bun run dev        # http://localhost:3000
bun test           # request validation, length cap, no-key path, prompt includes both skill files, recipe scoping
bun run lint && bun run typecheck && bun run build
```

## Env (all optional, server-side)

See `.env.example`.

| Var | Purpose |
| --- | --- |
| `ANTHROPIC_API_KEY` | Turns on live review. Without it the panel shows a sample. |
| `ANTHROPIC_WORKSPACE_ID` | Only for keys not scoped to one workspace; sent as `anthropic-workspace-id`. |
| `ANTHROPIC_MODEL` | Defaults to `claude-sonnet-5-5`. |

Input is capped at 6,000 characters and output at 4,000 tokens. Vercel Root Directory: `apps/agent-taste-lab`.

## Credit

Rules, values and the review skill are by Emil Kowalski: [github.com/emilkowalski/skills](https://github.com/emilkowalski/skills), MIT, Copyright (c) 2026 Emil Kowalski. Vendored verbatim in `src/skills/emil/` with the LICENSE, from snapshot commit `cdc447ac47ade70daa931b5134a56f9ba0b26e95` (2026-11-29). Essay: [Agents with taste](https://emilkowal.ski/ui/agents-with-taste). Bookmark: [x.com/emilkowalski/status/2046556609585795084](https://x.com/emilkowalski/status/2046556609585795084). Not affiliated with Emil Kowalski.

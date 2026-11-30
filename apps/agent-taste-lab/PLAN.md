# Agent Taste Lab: PLAN

## Goal

Build `apps/agent-taste-lab/`, a single-user Next.js + Bun app in this repository, deployed later to Vercel production (not in this build PR). A visitor picks a common UI moment (modal, dropdown, toast, list entrance, button press) and watches two versions of the same component play side by side: a "default agent" version with the mistakes Emil Kowalski's skills are written to catch, and a "with Emil's skills" version that follows his published rules. Every difference is a labeled fix that cites the rule it comes from (for example "ease-in on enter changed to ease-out, 400ms to 200ms"). An optional live panel lets the visitor paste their own animation CSS or JSX and get a review from Claude Sonnet that uses Emil's `review-animations` skill as its instructions. The side-by-side path works with zero secrets.

Source: bookmark https://x.com/emilkowalski/status/2046556609585795084, repo https://github.com/emilkowalski/skills, essay https://emilkowal.ski/ui/agents-with-taste, skill gallery https://aiforui.dev/skills, easing tip https://emilkowal.ski/ui/7-practical-animation-tips. GitHub data fetched 2026-11-30 around 1:55 PM PT with `gh repo view`: 61,507 stars, 3,679 forks, license MIT, default branch `main`, created 2026-03-16, last push 2026-11-29. Repo description: "Skills for Designers and Engineers." Vendored snapshot commit `cdc447ac47ade70daa931b5134a56f9ba0b26e95` (2026-11-29). All links above returned HTTP 200 on 2026-11-30.

License: MIT, "Copyright (c) 2026 Emil Kowalski". The full LICENSE is vendored at `PLAN-data/emil-skills/LICENSE`. Keep it next to any skill text the app ships, and credit Emil and the repo in the UI and README.

## Background (embedded facts; do not re-research)

`emilkowalski/skills` is a pack of agent skills (Markdown `SKILL.md` files) for designers and engineers. The README says agents "don't have great taste": they pick `ease-in` for an enter animation that should be `ease-out`, or a solid border instead of a semi-transparent shadow. The skills list those small mistakes and how to fix them. Install: `npx skills@latest add emilkowalski/skills`, or in Claude Code `/plugin marketplace add emilkowalski/skills` then `/plugin install emil@emilkowalski` (skills are then called as `/emil:animate`, `/emil:review-animations`).

Skills in the snapshot (19): emil-design-eng, animate, animate-expo, review-animations, improve-animations, find-animation-opportunities, remove-animations, choreograph, animation-performance, animation-vocabulary, apple-design, gestures, pick-ui-library, prototype, mobile-native, break-ui, learn-taste, ask-emil, ask-sonner (plus write-swift in the tree). The demo uses `review-animations` (strict review) and its `STANDARDS.md` (exact values). Both are vendored verbatim in `PLAN-data/emil-skills/`. Read them; they are the rule source for every label in the app.

Key rules (from the vendored files; cite these, do not approximate):

- Never `ease-in` on UI. Enter or exit uses `ease-out`; on-screen movement `ease-in-out`; hover or color `ease`. Strong curves: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`.
- Durations: button press 100 to 160ms, tooltips and small popovers 125 to 200ms, dropdowns 150 to 250ms, modals and drawers 200 to 500ms. UI stays under 300ms except modals, drawers, sheets and toasts. Sonner-style toasts use 400ms `ease`.
- Never `scale(0)`; start from `scale(0.9 to 0.97)` plus `opacity: 0`. Popovers and dropdowns scale from their trigger (`transform-origin`), not center. Modals stay centered.
- Toasts and toggles must be interruptible: CSS transitions, not keyframes.
- Animate `transform` and `opacity`, not `width`, `height`, `margin`, `padding`, `top`, `left`. No `transition: all`.
- Honor `prefers-reduced-motion` (gentler, keep opacity, drop movement). Gate hover motion behind `@media (hover: hover) and (pointer: fine)`.
- Stagger group entrances 30 to 80ms; never block interaction.
- Button press: `transform: scale(0.97)` on `:active`, `transition: transform 160ms var(--ease-out)`.
- Keyboard and 100+/day actions get no animation.
- Review output format: a Before / After / Why table, then a verdict grouped by impact tier, ending with Block or Approve.

## The five moments (the core content)

Each moment is one real, playable component rendered twice from the same markup with two CSS recipes. The "default" recipe is hand-written for this demo from the mistakes the skill's own "Aggressive Escalation Triggers" list names. Say that plainly in the UI: "Default version: typical agent output, reconstructed from the mistakes Emil's skill flags. Not a recorded agent run." The "with skills" recipe uses the values above.

1. **Modal open/close.** Default: `transition: all 400ms ease-in`, enters from `scale(0)`. Skills: `transform` and `opacity` only, from `scale(0.96)` plus `opacity: 0`, 250ms `var(--ease-out)`, origin center (modals exempt), faster exit than enter is fine.
2. **Dropdown menu.** Default: 350ms `ease-in`, `transform-origin: center`, `scale(0)`. Skills: 180ms `var(--ease-out)`, origin at the trigger, from `scale(0.96)` plus opacity.
3. **Toast stack.** Default: `@keyframes` slide-in that restarts from zero when toasts are added fast. Skills: interruptible CSS transition with `@starting-style`, `translateY(100%)`, 400ms `ease` (Sonner exception). The visitor can click "Add toast" rapidly to feel the difference.
4. **List entrance.** Default: every row fades in at once (or animates `height` and `margin`). Skills: `translateY(8px)` plus opacity, 300ms `var(--ease-out)`, 30 to 80ms non-uniform stagger, interaction never blocked.
5. **Button press.** Default: no press feedback, or a symmetric 300ms `ease-in` scale with ungated hover motion. Skills: `scale(0.97)` on `:active`, 160ms `var(--ease-out)`, hover gated by `(hover: hover) and (pointer: fine)`.

Each moment shows a fix list: one row per change with Before, After, and the cited rule (match the review skill's table format). A "Slow motion" toggle (multiply durations by 4) helps the visitor see the curves, which is what the standards file itself recommends. A "Replay" button replays both sides at once. A reduced-motion toggle shows the gentler variant.

## MVP and acceptance criteria

1. **First load is already playing.** The default view is the Modal moment, both sides visible, with Replay, Slow motion, and the fix list filled. Not a blank form. Works with zero secrets.
2. **All five moments.** The visitor can switch among the five; each plays both versions from the same markup and shows its fix list with cited rules. Toast "Add toast" rapid clicks visibly restart the default and retarget the skills version.
3. **Honest labeling.** The UI states the default side is reconstructed from the skill's flag list, not a recorded agent run, and the right side follows Emil's published values.
4. **Optional live review.** A panel where the visitor pastes CSS or JSX (prefilled with the current moment's default recipe) and clicks Review. A server route `/api/review` sends it to Claude Sonnet with the vendored `review-animations` SKILL.md and STANDARDS.md as the system prompt and returns the Before / After / Why table plus the Block or Approve verdict, rendered as a table. Model `claude-sonnet-5-5` by default (overridable with `ANTHROPIC_MODEL`). Server-side key only. With no key, the panel shows a clear "Live review is off on this deploy" state plus a sample review for the current moment, written by hand in the skill's format and labeled as a sample. Cap input length (for example 6,000 characters) and output tokens.
5. **Look and provenance.** Clean, light, design-engineering feel (it is a taste demo, so polish matters; use the skills' own rules on the app's own motion). A source panel links the bookmark, repo, essay, gallery, LICENSE, the snapshot commit SHA, and the star count with its fetch date (61,507 on 2026-11-30 from GitHub).

## MVP outs

- Running Claude Code or installing the skills in a real agent session at runtime.
- Recording real agent outputs for the default side (it is reconstructed and labeled so).
- Covering all 19 skills; the demo is motion only.
- React Native or Expo variants.
- Accounts, saving reviews, or a public gallery.
- Creating the Vercel project, editing the root README Live demos table, creating a new GitHub repo, or touching sibling apps.

## Stack

- Next.js App Router, React and TypeScript, matching recent sibling apps. Bun for everything. Write `bunfig.toml` with `[install] minimumReleaseAge = 259200` before the first install.
- shadcn/ui for chrome (moment tabs, toggles, fix table, review panel, source panel). Plain CSS for the animated components so the recipes are readable and exact. No animation library is required.
- `@anthropic-ai/sdk` for `/api/review` only.
- Env, all optional and server-side: `ANTHROPIC_API_KEY`, `ANTHROPIC_WORKSPACE_ID` (only for keys not scoped to one workspace, sent as `anthropic-workspace-id`, same pattern as `apps/claude-code-mods` and `apps/cutaway-lab`), `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`). Commit `.env.example` explaining each and add `!.env.example` to the app `.gitignore`.
- Vercel Root Directory `apps/agent-taste-lab`.

## Tasks

1. Scaffold under `apps/agent-taste-lab/` only. bunfig first, then install, then shadcn.
2. Copy `PLAN-data/emil-skills/` into the app's source (for example `src/skills/emil/`) with the LICENSE beside it. Data file for the five moments: both recipes, fix rows, cited rule ids.
3. Build the moment player: same markup, two recipes, Replay, Slow motion, reduced-motion toggle, rapid Add toast.
4. Build `/api/review` and the review panel with the no-key sample state. Unit tests: request validation, length cap, no-key path, prompt includes both vendored files.
5. README: what it is and is not, credit (Emil Kowalski, MIT, repo, essay, bookmark, SHA), how to run, env vars, the reconstructed-default note.

## Screenshot proof requirements

In the PR body link a Claude artifact or other off-repo host (commit no media) with stills and a short clip showing: (1) first load on Modal with both sides and the fix list, (2) the Dropdown moment in Slow motion showing the trigger-origin difference, (3) rapid Add toast on both sides, (4) the List entrance stagger, (5) the review panel in no-key sample state, and (6) if a key is available in the build environment, one real live review result; otherwise say plainly it was not tested live. Screenshots must show real content, not a loading state.

## Build instructions for the coding session

Build only in `apps/agent-taste-lab/` plus, in the build PR, moving tracking id `2046556609585795084` (slug `agent-taste-lab`) from `proposed` to `built` in `tracking/seen-bookmarks.json`. Branch `demo-agent-taste-lab`, one PR to `main`. Do not create the Vercel project, do not edit the root README Live demos table, do not create a repo, do not touch sibling apps. No secrets in the repo or PR. No em dashes or en dashes anywhere you write (README, PR body, commits, UI copy; replace them if a generator adds them). The vendored skill files are Emil's text and stay verbatim. If a link in this PLAN fails to load, use the facts and files embedded here and stop to report the failed link rather than searching elsewhere or inventing numbers.

## Deferred

- A "record real agents" mode that runs Sonnet with and without the skill and stores both outputs.
- More moments (drawer with drag dismiss, accordion, tabs, tooltip groups).
- Other skills from the pack (break-ui, mobile-native, pick-ui-library).

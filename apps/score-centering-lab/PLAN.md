# Score Centering Lab: PLAN

## Goal

Build `apps/score-centering-lab/`, a single-user Next.js + Bun app, live on Vercel. A tiny toy model learns from answers written by a slightly different copy of itself. The visitor sets how far apart the two copies are, gives every answer the same reward, and watches the model drift when it should sit still. Then they turn score centering on and see the drift cancel.

Source: bookmark https://x.com/chengxilics/status/2137981129064071188 (a walkthrough of RL through one restaurant booking), repo https://github.com/martin-marek/score-centering, paper https://arxiv.org/abs/2609.20807.

## Research (checked 2027-01-01)

- Repo: 270 stars, MIT, Copyright (c) 2026 Martin Marek, last push 2026-10-27, HEAD `fdca22b`. It is a JAX training framework (`losses.py`) with GPU experiments. The README gives a short reference loss in JAX and PyTorch; `tests/test_loss.py` checks that the expected gradient under a mismatched sampler is zero with centering and nonzero without.
- Paper: Marek and Ryabinin, Together AI, "Score Centering Stabilizes Off-policy Reinforcement Learning". With a constant reward the expected policy gradient is `R * (q - p)` on the logits, so the trainer `p` is pulled toward the sampler `q`. Centering subtracts the expected score under `q`, and with top-k logprobs the tail of `q` is modeled as the trainer's tail rescaled to the same mass (Eq. 6).
- The paper's quickest test of mismatch adds a fixed Gaussian offset to the sampler's weights (Section 5.2). Our toy does the same on its logits.
- The bookmark post teaches RL with one restaurant booking. We write our own story and copy no text or images from it.
- All three source links return 200 (the post read through the X CLI).

## Live, scripted, not possible

- LIVE, in the browser: the toy model (logits over 12 next words), sampling, the published centering loss rewritten in TypeScript (gradient written by hand), and the training steps.
- SCRIPTED, labelled: the booking story that introduces the idea, in our own words.
- Said on the page: this is a toy. Training a real language model needs GPUs and cannot run on Vercel. The paper's results are its authors', not ours.
- No API key and no server code.

## Toy model

- One prompt ("Your table is ...") and 12 candidate words. Trainer `p = softmax(theta)`. Sampler `q = softmax(theta + distance * offset)`, where `offset` is a seeded random direction held fixed until the visitor rolls a new one. The sampler follows the trainer after every step.
- A step samples N answers from `q`, gives each the same reward, and applies plain gradient ascent with the gradient of the reference loss. "All words" mode uses the exact expectation, with no sampling noise.
- Score centering uses the top-k head of `q` and the tail model above; k = 12 is exact.

## Single-user MVP

1. Booking story: a few scripted cards where four attempts all succeed and get the same score, so there is nothing to learn, then a button into the lab.
2. Controls: distance between the copies, the one reward (from -1 to +1), answers per step (with "all words"), top-k, play, step, reset, new direction, and the fix switch.
3. Word bars: trainer now, trainer at start, sampler.
4. Drift chart: how far the model has moved from its start at each step, coloured by whether the fix was on, plus a small map of the path.
5. Plain words readout: moving or holding still, and why. It says that with the fix on, sampled runs still jiggle (sampling noise that averages to zero) and a top-k below 12 can leave a little drift.
6. "What the paper says" and credits panel: authors, MIT notice, links, the paper's stated limit (the fix cancels drift only; under severe staleness it does best combined with importance sampling), and live / scripted labels.

## Acceptance criteria

1. The live URL loads with no key; play shows the model drifting at the default settings with the fix off, and holding with it on.
2. Tests (`bun test`): the TypeScript gradient matches values produced by the repo's published JAX loss (committed fixtures, with the script that made them) and matches finite differences; like the repo's test, the expected gradient is zero with full centering and nonzero without; over 300 exact steps the plain run moves and the centered run stays at its start; in a sampled run the centered model ends much closer to its start than the plain one.
3. `bun run build`, lint, typecheck and tests pass; the Vercel deploy from main works.
4. The toy label, live / scripted labels, credits and MIT notice are on the page and in the README. No em or en dashes.

## Tasks

1. Scaffold `apps/score-centering-lab/` mirroring `apps/cookie-sort-sim` (Next.js App Router, Bun, Tailwind, shadcn/ui, `bunfig.toml` with `minimumReleaseAge = 259200` before the first install, `vercel.json`).
2. `src/core/`: softmax, the ported loss and gradient (keeping the MIT notice), the toy model and training step. No DOM.
3. `scripts/fixtures.py`: run the published JAX loss on CPU and write the fixtures.
4. `src/components/`: story, controls, word bars, drift chart, sources.
5. README, tracking entry moved to `built`.
6. Vercel project with root `apps/score-centering-lab` and the ignored build step; deploy from main.

## Stack and env

Bun, Next.js App Router, TypeScript, Tailwind, shadcn/ui; charts in plain SVG. No env vars.

## Deferred

Importance sampling side by side, multi-token answers, a real language model.

## Proof

Screenshots and one short video hosted off-repo: the drift with the fix off, the flat line after turning it on, the story.

## Build instructions

Build only in `apps/score-centering-lab/`, plus a `built` entry in `tracking/seen-bookmarks.json` for bookmark `2137981129064071188`, slug `score-centering-lab`. One PR to `main`. Do not create a GitHub repo, do not edit the root README Live demos table in the build PR, do not touch sibling apps.

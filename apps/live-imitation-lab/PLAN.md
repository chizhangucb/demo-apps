# Live Imitation Lab: PLAN

## Goal

Build `apps/live-imitation-lab/`, a single-user Next.js + Bun app in this repository, deployed later to Vercel production (not in this build PR). It lets a visitor feel the live imitation loop from Stanford's IRIS Lab (Chelsea Finn's lab): teach a simulated 2D two-link robot arm a reaching task by dragging it, watch a small policy train live in the browser while the arm always runs the newest weights, and hold a key to take over and correct it when it goes wrong. A session timeline is colored by who moved the arm (human demo, policy, human takeover). Everything runs in the browser, with zero secrets and no server calls.

Source: bookmark https://x.com/aneeshers/status/2130012198521167876 ("Introducing Live imitation. We found a new way to learn robot policies from scratch, some in just 20 minutes."), repo https://github.com/Aneeshers/live-imitation, site https://aneeshers.github.io/live-imitation/, paper https://aneeshers.github.io/live-imitation/assets/live_imitation.pdf. All returned HTTP 200 on 2026-12-10. GitHub data fetched 2026-12-10 with `gh repo view`: 95 stars, 4 forks, created 2026-12-07, last push 2026-12-10, **no license file**. Snapshot commit `a4fb1b9462e155877c2e9bed87b61655db8b7eff`.

**License rule:** with no license, the repo's code, images and GIFs are all rights reserved. Copy nothing from it: no code, no images, no GIFs, no long quotes. Write a fresh, much simpler implementation of the published idea, link to their site and repo for the real thing, and credit the authors (Aneesh Muppidi, Lars Ankile, John Hua Yao, Ajay Sridhar, Ji Woong Kim, Chelsea Finn; Stanford).

## Background (embedded facts from the README, do not re-research)

- Live imitation teaches a real robot a new manipulation task while you teach it. You demonstrate by moving the arms by hand, a diffusion policy trains live on a GPU machine, and the robot always runs the latest weights. When the policy goes wrong you step on a foot pedal and correct it by hand.
- The data rule is human-gated DAgger (HG-DAgger, Kelly et al., 2019, https://arxiv.org/abs/1810.02890). What is new is the speed: the learner trains at 6,800 to 7,700 examples per second on two GPUs, answers each policy query in a median of 11.8 ms, and the deployed weights are a median of 115 ms old when you take over.
- Results: across nine real-world bimanual tasks, 88 to 100% success on seven tasks in 17 to 40 minutes of robot power-on, and 63 to 69% on the two hardest within an hour. Against Online HG-DAgger, EXPO-FT and HIL-SERL on four tasks, it reaches the best baseline's final success in 2.9 to 6.5 times less wall-clock time, and at the same online learning time it is 12 to 25 points above the best baseline.
- Session flow: after 10 successful demonstrations the learner fixes its normalization and starts training. Once the BC loss is below 1 (it starts around 4), the policy starts the episodes. Only the human steps of successful episodes are trained on, so every correction must end in a success. Two intervention styles work best: policy starts and you take over to finish; or you start, hand over, and take over again to finish.
- Their framing: measure wall-clock time from power-on, not online samples.

## MVP and acceptance criteria

1. **First load is ready to teach.** A canvas with a 2D two-link arm, a target, and a short coach line ("Drag the arm tip to the target. 3 to 10 demos to start."). A "Watch a sample session" button plays a pre-recorded session of this sim (recorded by the build from the app itself, not from the paper) so a visitor who will not drag still sees the loop. Works with zero secrets.
2. **Demonstrate.** Dragging the arm tip records (state, action) steps; a successful episode is one that reaches the target in time. Target position is randomized per episode.
3. **Live training.** A small MLP policy (state: joint angles, velocities, target; action: joint velocity deltas) trains continuously in a Web Worker on human steps from successful episodes only (HG-DAgger rule). Normalization is fixed after the first N successful demos (default 5 in the sim, shown as "paper uses 10 on real robots"). A status line shows updates per second, loss, and weights age in ms. Use TensorFlow.js or a hand-written MLP; keep it fast on a laptop.
4. **Policy runs, human takes over.** Once loss is below a threshold, new episodes start under the policy, which always uses the newest weights. Holding Space (or a big on-screen "Take over" button for touch) hands control to the human; releasing hands back. Takeover steps are logged as training data if the episode ends in success.
5. **Session timeline.** A bar for the whole session colored by who moved the arm (demo, policy, takeover, reset), plus a success-rate chart against wall-clock seconds from page load. The visitor should see autonomous success rise within a few minutes.
6. **Real results panel.** The published numbers above with their source, a link to the site's video, and a clear note: "This sim is a toy recreation of the idea. The real method trains a diffusion policy on two GPUs and drives physical bimanual arms."

## MVP outs

- Any code, asset or GIF from the repo (no license).
- Diffusion policies, cameras, RL add-ons (IDQL, residual), real hardware.
- Server-side training or any API.
- Creating the Vercel project, editing the root README Live demos table, creating a repo, or touching sibling apps.

## Stack

- Next.js App Router, React and TypeScript, matching recent sibling apps. Bun for everything. Write `bunfig.toml` with `[install] minimumReleaseAge = 259200` before the first install.
- Canvas 2D for the arm, a Web Worker for training, shadcn/ui for chrome.
- No env vars. Commit `.env.example` saying none are required (see `apps/efe-agent-arena/.env.example`).
- Vercel Root Directory `apps/live-imitation-lab`.

## Tasks

1. Scaffold under `apps/live-imitation-lab/` only. bunfig first, then install, then shadcn.
2. Arm kinematics and episode logic, with unit tests (forward kinematics, success check, HG-DAgger data filter: only human steps of successful episodes).
3. Worker trainer and weights hand-off; check loss falls on scripted demos in a test.
4. UI: canvas, takeover controls, status line, timeline, success chart, results panel.
5. Record a sample session from the app (scripted demos plus a few takeovers) as a fixture for "Watch a sample session".
6. README: what it is and is not, credit and links, the no-license note, how to run.

## Screenshot proof requirements

In the PR body link a Claude artifact or other off-repo host (commit no media) with stills and a short clip showing: (1) first load, (2) a demonstration in progress, (3) the policy running with the status line showing loss and weights age, (4) a takeover with the timeline colors, (5) the success chart after a sample session. Real content, not loading states. State the time from first demo to first autonomous success in the recorded session.

## Build instructions for the coding session

Build only in `apps/live-imitation-lab/` plus, in the build PR, moving tracking slug `live-imitation-lab` from `proposed` to `built` in `tracking/seen-bookmarks.json`. Branch `demo-live-imitation-lab`, one PR to `main`. Do not create the Vercel project, do not edit the root README Live demos table, do not create a repo, do not touch sibling apps. No secrets. No em dashes or en dashes anywhere you write. Copy nothing from the source repo. If a link in this PLAN fails to load, use the facts embedded here and stop to report the failed link rather than inventing numbers.

## Deferred

- Two-arm task, obstacles, or a small action-chunking policy closer to the paper.
- Comparison mode against offline behavior cloning on the same demos.

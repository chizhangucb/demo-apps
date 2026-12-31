# Cookie Sort Sim: PLAN

## Goal

Build `apps/cookie-sort-sim/`, a single-user Next.js + Bun app, live on Vercel. A simulated I2RT YAM arm picks cookies off a moving conveyor belt and sorts them into two boxes, in 3D in the browser. The visitor changes belt speed, cookie spacing and how far ahead the arm aims, then watches it catch or miss, with a running score. A small version of the "cookie factory" example in Google DeepMind's Antigravity Robotics Plugin, written fresh.

Source: bookmark https://x.com/ZhutianYang_/status/2123233209295249766, repo https://github.com/google-deepmind/robotics-antigravity-plugin, simulator https://mujoco.org/, arm model https://github.com/google-deepmind/mujoco_menagerie/tree/main/i2rt_yam.

## Research (checked 2026-12-31)

- Plugin repo: 659 stars, Apache-2.0, last push 2026-12-18, HEAD `d4a1de7`. Its cookie factory example (in `plugins/robotics_planning_and_control/README.md`) is two GIFs and a sentence: an I2RT YAM Pro arm sorts cookies from a moving belt into two boxes, the same controller in MuJoCo and on the real robot. The repo ships no scene or controller for it, so ours is new code. We copy no code or images from it.
- Arm model: `mujoco_menagerie/i2rt_yam`, MIT, Copyright (c) 2025 i2rt robotics. We copy `yam.xml`, the 17 STL meshes it uses and `LICENSE` into `public/yam/`, unchanged.
- MuJoCo WASM: `@mujoco/mujoco` 4.2.0, Apache-2.0, published by Google DeepMind. Single-threaded build, so no cross-origin isolation headers.
- All four source links return 200.

## Laptop speed test (run 2026-12-31, Bun on an Apple Silicon Mac)

`yam.xml` plus a belt and 8 cookie bodies compiled in 120 ms and stepped in 0.034 ms per step. At a 4 ms time step that is about 9 ms of CPU per simulated second, under 1 percent of one core. So physics is not the risk; download size and drawing are. The meshes are about 5 MB and the WASM file about 10 MB, so the page shows a loading state, and drawing keeps to flat materials and one shadow light. A browser frame rate check is an acceptance criterion below.

## Live and scripted

- LIVE: MuJoCo physics in the visitor's browser with the YAM model: the arm's joints are driven by its position actuators, so it lags its targets as the model does. Cookies are free bodies that the belt carries and that fall into the boxes.
- LIVE, our own code: the controller (pick the next cookie, predict where it will be, solve inverse kinematics, run the pick and place motion).
- SIMPLIFIED, labelled on the page: the grip. If the gripper is within a small distance of the cookie when it closes, the cookie is held by following the gripper until released over a box. Finger friction is not simulated. The belt is a velocity set on resting cookies, not a moving surface.
- SCRIPTED, labelled: "How an agent would build this" panel replays a written prompt turning into the scene and controller steps. It is authored by us, not a recording of Antigravity.
- Not possible on Vercel, said on the page: Google Antigravity itself (a desktop agent product) and a real robot arm.
- No API key and no server code.

## Single-user MVP

1. 3D view: the arm, belt, cookies in two flavours (chocolate and vanilla), two labelled boxes. Orbit with the mouse.
2. Three sliders: belt speed, cookie spacing, aim ahead (seconds the arm aims in front of the cookie). Changes apply live.
3. Play, pause, reset. Speed 1x only.
4. Score: sorted, missed, wrong box, and the last miss distance with "aimed too far ahead" or "aimed too far behind".
5. A marker showing where the arm is aiming.
6. "Best aim" hint button that sets a tuned value, so a visitor can see a clean run.
7. Scripted agent replay panel.
8. Sources and credits panel: plugin repo, MuJoCo, YAM model with its MIT notice, bookmark, what is live, simplified and scripted.

## Acceptance criteria

1. The live URL loads the simulation and the arm starts sorting with no click and no key.
2. At default settings the arm sorts at least 8 of the first 10 cookies into the right box. A headless test runs the same controller and physics and asserts it.
3. Aim ahead set far off (0 at a fast belt, or the slider maximum) causes misses; the test asserts it.
4. Tests (`bun test`): the headless runs above, the inverse kinematics reaches points over the belt and both boxes within 1 cm, the scoring rules, and spawn spacing.
5. The page draws at 50 fps or more in Chrome on this Mac, measured on production.
6. `bun run build`, lint, typecheck and tests pass; the Vercel deploy from main works.
7. Credits, the YAM MIT notice, the Apache-2.0 credit and the live / simplified / scripted labels are on the page and in the README. No em or en dashes.

## Tasks

1. Scaffold `apps/cookie-sort-sim/` mirroring `apps/skilladam-lab` (Next.js App Router, Bun, Tailwind, `bunfig.toml` with `minimumReleaseAge = 259200` before the first install, `vercel.json`).
2. `public/yam/` model files and `LICENSE`; a postinstall or build copy of the MuJoCo WASM to `public/mujoco/` if the bundler needs it.
3. `src/sim/`: scene XML, belt and spawner, inverse kinematics, controller, scoring. No DOM, so `bun test` runs it headless.
4. `src/components/`: three.js view built from the MuJoCo model's geoms, controls, score, agent replay, sources.
5. README, tracking entry moved to `built`.
6. Vercel project with root `apps/cookie-sort-sim` and the ignored build step; deploy from main.

## Stack and env

Bun, Next.js App Router, TypeScript, Tailwind, shadcn/ui for the controls, `three`, `@mujoco/mujoco`. No env vars.

## Deferred

Real finger contact grasping, cameras and vision, a second arm, sound, recording a run, mobile tuning beyond a usable layout.

## Proof

Screenshots and one short video hosted off-repo: arm mid pick, a clean score, a miss with a bad aim setting.

## Build instructions

Build only in `apps/cookie-sort-sim/`, plus a `built` entry in `tracking/seen-bookmarks.json` for bookmark `2123233209295249766`, slug `cookie-sort-sim`. One PR to `main`. Do not create a GitHub repo, do not edit the root README Live demos table in the build PR, do not touch sibling apps.

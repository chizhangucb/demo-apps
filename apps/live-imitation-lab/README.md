# Live Imitation Lab

Teach a simulated 2D two-link arm to reach a target by dragging it. A small policy trains live in your browser while you teach, and the arm always runs the newest weights. Hold Space (or drag, or press "Hold to take over") to correct it when it goes wrong. A timeline shows who moved the arm (human demo, policy, human takeover, reset), and a chart plots autonomous success against wall-clock seconds.

This is a toy recreation of **live imitation** by Aneesh Muppidi, Lars Ankile, John Hua Yao, Ajay Sridhar, Ji Woong Kim and Chelsea Finn (Stanford IRIS Lab). The real method trains a diffusion policy on two GPUs and drives physical bimanual arms. See their [project site](https://aneeshers.github.io/live-imitation/), [paper](https://aneeshers.github.io/live-imitation/assets/live_imitation.pdf), [code](https://github.com/Aneeshers/live-imitation) and [announcement](https://x.com/aneeshers/status/2130012198521167876).

**No license, nothing copied.** The source repository has no license file, so its code, images and GIFs are all rights reserved. Nothing here comes from it. This app is an independent, much simpler implementation of the published idea, written from scratch.

## What it does

- **Demonstrate.** Press on the canvas and drag. The tip follows a smoothed copy of your pointer through a simple follow controller. Each 30 Hz step records the state (joint angles as cos/sin, joint velocities, target, tip-to-target error and its joint-space direction) and the action (change in joint velocity). An episode succeeds when the tip stays inside the target circle for 0.2 s.
- **Live training.** After 5 successful demos (the paper uses 10 on real robots) the normalization is fixed, and a Web Worker trains a hand-written 12 -> 64 -> 64 -> 2 tanh MLP with Adam. It runs without pause and posts fresh weights about every 30 ms. The Learner panel shows updates and examples per second, the loss, weights age, query time, and median weights age at takeover.
- **HG-DAgger data rule.** Only the human steps (demos and takeovers) of successful episodes are added to the training set ([Kelly et al., 2019](https://arxiv.org/abs/1810.02890)). Policy steps and failed episodes are dropped.
- **Policy runs, you take over.** Once the loss (MSE on normalized actions, which starts near 1) is below 0.35, every new episode starts under the policy. Holding Space, dragging on the canvas, or holding the on-screen button hands control back to you.
- **Sample session.** "Watch a sample session" replays `public/sample-session.json`, a session recorded from this app by `scripts/record.mjs`. That script drives the app in a real browser with a scripted person: mouse demos until the policy starts, then a takeover (Space or drag) whenever the policy has not finished within about 2 to 3 s.
- **Real results panel** with the published numbers and links.

## What it is not

There is no diffusion policy, no cameras, no RL add-ons and no hardware. There is no server, API or secret: everything runs in the browser.

## Run

```bash
bun install
bun run dev        # http://localhost:3000
bun test           # kinematics, success check, HG-DAgger filter, loss falls on scripted demos
bun run lint && bun run typecheck && bun run build
```

Re-record the sample session against a running app (Playwright is not an app dependency):

```bash
NODE_PATH=$(npm root -g) node scripts/record.mjs http://localhost:3000 public/sample-session.json 150
```

No environment variables are needed (see `.env.example`). Vercel Root Directory: `apps/live-imitation-lab`.

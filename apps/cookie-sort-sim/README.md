# Cookie Sort Sim

A simulated I2RT YAM arm picks cookies off a moving belt and sorts them into two boxes, in 3D in the browser. Change belt speed, cookie spacing and how far ahead the arm aims. A small version of the cookie factory example in Google DeepMind's [Antigravity Robotics Plugin](https://github.com/google-deepmind/robotics-antigravity-plugin), written fresh.

## Run

```sh
bun install && bun run dev
```

`bun run test` runs the same controller and physics headless. No env vars or keys.

## Live, simplified, scripted

- Live: [MuJoCo](https://mujoco.org/) (official WebAssembly build) in the browser with the YAM model, and our pick controller.
- Simplified: a cookie within 2.8 cm of the closing gripper follows it until released (no finger friction); the belt is a speed set on resting cookies.
- Scripted: the "How an agent would build this" replay. It is not a recording of Antigravity.
- Not on Vercel: Antigravity itself and a real arm.

## Credits and licenses

- Arm model in `public/yam/`: [MuJoCo Menagerie `i2rt_yam`](https://github.com/google-deepmind/mujoco_menagerie/tree/main/i2rt_yam), MIT, Copyright (c) 2025 i2rt robotics. Unchanged; notice in `public/yam/LICENSE`.
- MuJoCo and `@mujoco/mujoco`: Google DeepMind, Apache-2.0.
- Idea: the Antigravity Robotics Plugin, Google DeepMind, Apache-2.0. No code or images copied. Seen in [this post](https://x.com/ZhutianYang_/status/2123233209295249766).

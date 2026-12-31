// The browser fetches the MuJoCo engine from /mujoco/mujoco.wasm, so copy it out of node_modules.
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/mujoco", { recursive: true });
copyFileSync("node_modules/@mujoco/mujoco/mujoco.wasm", "public/mujoco/mujoco.wasm");

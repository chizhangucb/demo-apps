// Web Worker: trains continuously on the aggregated data and posts fresh
// weights every ~30 ms so the arm always runs the newest policy.

import { BATCH, Trainer, type Norm } from "./trainer";

export type ToWorker =
  | { type: "norm"; norm: Norm }
  | { type: "data"; X: Float32Array; Y: Float32Array }
  | { type: "pause"; paused: boolean };

export type FromWorker = {
  type: "weights";
  params: Float32Array;
  version: number;
  producedAt: number;
  loss: number;
  ups: number;
  examplesPerSec: number;
  size: number;
};

const trainer = new Trainer(3);
let running = false;
let paused = false;
let version = 0;
const history: { t: number; u: number }[] = [];

function loop() {
  if (paused || trainer.size === 0) {
    running = false;
    return;
  }
  const start = performance.now();
  let n = 0;
  while (performance.now() - start < 30) {
    trainer.train(4);
    n += 4;
  }
  const now = performance.now();
  history.push({ t: now, u: n });
  while (history.length && now - history[0].t > 1000) history.shift();
  const span = Math.max(now - (history[0]?.t ?? now) + 30, 30);
  const ups = (history.reduce((s, h) => s + h.u, 0) / span) * 1000;
  version += 1;
  const params = trainer.params.slice();
  const msg: FromWorker = {
    type: "weights",
    params,
    version,
    producedAt: Date.now(),
    loss: trainer.lossEma,
    ups,
    examplesPerSec: ups * BATCH,
    size: trainer.size,
  };
  (self as unknown as Worker).postMessage(msg, [params.buffer]);
  setTimeout(loop, 0);
}

function kick() {
  if (!running && !paused && trainer.size > 0) {
    running = true;
    setTimeout(loop, 0);
  }
}

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if (m.type === "norm") trainer.setNorm(m.norm);
  else if (m.type === "data") trainer.addData(m.X, m.Y);
  else if (m.type === "pause") paused = m.paused;
  kick();
};

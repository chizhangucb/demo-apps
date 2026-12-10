// Replays a recorded session log (the bundled sample session).

import { CODE_WHO, FRAME_FIELDS, type SessionLog } from "./session";
import type { ArmView, PanelView } from "./view";

export class Playback {
  readonly duration: number;
  private n: number;

  constructor(readonly log: SessionLog) {
    this.n = log.frames.length / FRAME_FIELDS;
    this.duration = this.n > 0 ? log.frames[(this.n - 1) * FRAME_FIELDS] : 0;
  }

  /** Index of the last frame at or before t. */
  private index(t: number): number {
    let lo = 0;
    let hi = this.n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.log.frames[mid * FRAME_FIELDS] <= t) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  arm(t: number): ArmView {
    const f = this.log.frames;
    const o = this.index(t) * FRAME_FIELDS;
    const hx = f[o + 6];
    return {
      q1: f[o + 1],
      q2: f[o + 2],
      target: { x: f[o + 3], y: f[o + 4] },
      who: CODE_WHO[f[o + 5]] ?? null,
      hand: hx === 99 ? null : { x: hx, y: f[o + 7] },
    };
  }

  panel(t: number): PanelView {
    const { snaps, segments, episodes, firstDemoAt, firstAutoSuccessAt } = this.log;
    let snap = null;
    for (const s of snaps) {
      if (s.t <= t) snap = s;
      else break;
    }
    return {
      t,
      snap,
      segments: segments.filter((s) => s.t0 <= t).map((s) => ({ ...s, t1: Math.min(s.t1, t) })),
      episodes: episodes.filter((e) => e.t1 <= t),
      firstDemoAt: firstDemoAt !== null && firstDemoAt <= t ? firstDemoAt : null,
      firstAutoSuccessAt:
        firstAutoSuccessAt !== null && firstAutoSuccessAt <= t ? firstAutoSuccessAt : null,
    };
  }
}

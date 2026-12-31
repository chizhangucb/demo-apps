import type { MainModule, MjData, MjModel } from "@mujoco/mujoco";
import { IkSolver, SEED, type Vec3 } from "./ik";
import { BELT, BOX, BOXES, COOKIE, POOL, TIMESTEP, flavourOf } from "./scene";

export type Params = { speed: number; spacing: number; aim: number };
export const LIMITS = {
  speed: { min: 0.04, max: 0.2, step: 0.005 },
  spacing: { min: 0.1, max: 0.35, step: 0.01 },
  aim: { min: 0, max: 2.5, step: 0.05 },
};
export const DEFAULTS: Params = { speed: 0.08, spacing: 0.2, aim: 0.6 };

export type Score = { sorted: number; missed: number; wrong: number };
export type LastPick = { missCm: number; side: "ahead" | "behind"; caught: boolean };

/** "missed" is already scored but still riding the belt. */
type CookieState = "idle" | "belt" | "missed" | "held" | "falling" | "done";
type Cookie = { state: CookieState; tried: boolean; bodyId: number; geomId: number; qadr: number; vadr: number };
type Phase = "ready" | "approach" | "descend" | "close" | "lift" | "carry" | "release";

const DURATION: Record<Exclude<Phase, "ready">, number> = {
  approach: 0.45,
  descend: 0.3,
  close: 0.12,
  lift: 0.22,
  carry: 0.55,
  release: 0.15,
};
const GRIP_OPEN = 0.037;
const GRIP_HOLD = 0.01;
/** The simplified grip: caught when the gripper centre is this close to the cookie centre. */
export const CATCH_RADIUS = 0.028;
const PICK_Z = BELT.top + COOKIE.halfHeight;
const HOVER_Z = PICK_Z + 0.09;
const WINDOW = { min: -0.17, max: 0.14 };
const PARK_X = 1;

const smooth = (t: number) => t * t * (3 - 2 * t);

export class CookieSim {
  readonly data: MjData;
  readonly ik: IkSolver;
  params: Params;
  score: Score = { sorted: 0, missed: 0, wrong: 0 };
  lastPick: LastPick | null = null;
  /** Where the arm is aiming, on the belt, or null when waiting. */
  aimPoint: Vec3 | null = null;
  phase: Phase = "ready";
  time = 0;
  spawned = 0;
  /** How far the belt has run, in metres. */
  beltTravel = 0;
  private cookies: Cookie[] = [];
  private target = -1;
  private phaseStart = 0;
  private from = [...SEED];
  private to = [...SEED];
  private sinceSpawn = 0;
  private nextSlot = 0;

  constructor(private mj: MainModule, readonly model: MjModel, params: Params = DEFAULTS) {
    this.data = new mj.MjData(model);
    this.ik = new IkSolver(mj, model);
    this.params = { ...params };
    const bodyType = mj.mjtObj.mjOBJ_BODY.value;
    const geomType = mj.mjtObj.mjOBJ_GEOM.value;
    for (let i = 0; i < POOL; i++) {
      const bodyId = mj.mj_name2id(model, bodyType, `cookie${i}`);
      const joint = model.body_jntadr[bodyId];
      this.cookies.push({
        state: "idle",
        tried: false,
        bodyId,
        geomId: mj.mj_name2id(model, geomType, `cookie${i}`),
        qadr: model.jnt_qposadr[joint],
        vadr: model.jnt_dofadr[joint],
      });
    }
    this.reset();
  }

  reset() {
    this.mj.mj_resetData(this.model, this.data);
    this.score = { sorted: 0, missed: 0, wrong: 0 };
    this.lastPick = null;
    this.aimPoint = null;
    this.phase = "ready";
    this.time = 0;
    this.spawned = 0;
    this.beltTravel = 0;
    this.target = -1;
    this.sinceSpawn = Infinity;
    this.nextSlot = 0;
    this.from = this.ik.solve([BELT.x, 0, HOVER_Z]).q;
    this.to = [...this.from];
    for (let i = 0; i < 6; i++) {
      this.data.qpos[i] = this.from[i];
      this.data.ctrl[i] = this.from[i];
    }
    this.data.ctrl[6] = GRIP_OPEN;
    this.cookies.forEach((c, i) => this.park(c, i));
    this.mj.mj_forward(this.model, this.data);
  }

  cookiePosition(i: number): Vec3 {
    const a = this.cookies[i].qadr;
    const q = this.data.qpos;
    return [q[a], q[a + 1], q[a + 2]];
  }

  private park(c: Cookie, i: number) {
    c.state = "idle";
    c.tried = false;
    this.model.geom_contype[c.geomId] = 1;
    this.place(c, [PARK_X + i * 0.08, 0, COOKIE.halfHeight]);
  }

  private place(c: Cookie, p: Vec3) {
    const q = this.data.qpos;
    q[c.qadr] = p[0];
    q[c.qadr + 1] = p[1];
    q[c.qadr + 2] = p[2];
    q[c.qadr + 3] = 1;
    q[c.qadr + 4] = q[c.qadr + 5] = q[c.qadr + 6] = 0;
    for (let k = 0; k < 6; k++) this.data.qvel[c.vadr + k] = 0;
  }

  private spawn() {
    if (this.sinceSpawn < this.params.spacing) return;
    for (let k = 0; k < POOL; k++) {
      const i = (this.nextSlot + k) % POOL;
      const c = this.cookies[i];
      if (c.state !== "idle" && c.state !== "done") continue;
      this.park(c, i);
      c.state = "belt";
      this.place(c, [BELT.x, BELT.yStart, PICK_Z + 0.001]);
      this.nextSlot = i + 1;
      this.sinceSpawn = 0;
      this.spawned++;
      return;
    }
  }

  private graspPosition(): Vec3 {
    const s = this.ik.site;
    const p = this.data.site_xpos;
    return [p[3 * s], p[3 * s + 1], p[3 * s + 2]];
  }

  private moveTo(phase: Exclude<Phase, "ready">, goal: Vec3 | null) {
    this.phase = phase;
    this.phaseStart = this.time;
    this.from = [...this.to];
    if (goal) this.to = this.ik.solve(goal).q;
  }

  private chooseTarget() {
    let best = -1;
    let bestY = Infinity;
    for (let i = 0; i < POOL; i++) {
      const c = this.cookies[i];
      if (c.state !== "belt" || c.tried) continue;
      const y = this.cookiePosition(i)[1];
      const aimY = y - this.params.speed * this.params.aim;
      if (aimY < WINDOW.min || aimY > WINDOW.max) continue;
      if (y < bestY) {
        best = i;
        bestY = y;
      }
    }
    if (best < 0) return;
    this.target = best;
    this.cookies[best].tried = true;
    this.aimPoint = [BELT.x, bestY - this.params.speed * this.params.aim, PICK_Z];
    this.moveTo("approach", [this.aimPoint[0], this.aimPoint[1], HOVER_Z]);
  }

  private control() {
    if (this.phase === "ready") {
      this.chooseTarget();
      if (this.phase === "ready") return;
    }
    const phase = this.phase as Exclude<Phase, "ready">;
    const t = Math.min(1, (this.time - this.phaseStart) / DURATION[phase]);
    const s = smooth(t);
    for (let i = 0; i < 6; i++) this.data.ctrl[i] = this.from[i] + (this.to[i] - this.from[i]) * s;
    if (t < 1) return;

    const c = this.cookies[this.target];
    const aim = this.aimPoint;
    if (phase === "approach" && aim) this.moveTo("descend", aim);
    else if (phase === "descend") {
      this.data.ctrl[6] = GRIP_HOLD;
      this.moveTo("close", null);
    } else if (phase === "close") {
      this.grab(c);
      const g = this.graspPosition();
      this.moveTo("lift", [g[0], g[1], HOVER_Z + 0.02]);
    } else if (phase === "lift") {
      if (c.state === "held") {
        const box = BOXES[flavourOf(this.target)];
        this.moveTo("carry", [box.x, box.y, BOX.height + 0.07]);
      } else this.finishCycle();
    } else if (phase === "carry") {
      this.release(c);
      this.moveTo("release", null);
    } else if (phase === "release") this.finishCycle();
  }

  private finishCycle() {
    this.data.ctrl[6] = GRIP_OPEN;
    this.aimPoint = null;
    this.phase = "ready";
  }

  private grab(c: Cookie) {
    const g = this.graspPosition();
    const p = this.cookiePosition(this.target);
    const flat = Math.hypot(g[0] - p[0], g[1] - p[1]);
    const caught = c.state === "belt" && flat <= CATCH_RADIUS && Math.abs(g[2] - p[2]) <= 0.035;
    // The belt runs towards -y, so an aim below the cookie was too far ahead of it.
    const side = g[1] < p[1] ? "ahead" : "behind";
    this.lastPick = { missCm: flat * 100, side, caught };
    if (caught) {
      c.state = "held";
      this.model.geom_contype[c.geomId] = 0;
    } else if (c.state === "belt") this.miss(c);
  }

  private miss(c: Cookie) {
    this.score.missed++;
    c.state = "missed";
  }

  private release(c: Cookie) {
    if (c.state !== "held") return;
    c.state = "falling";
    this.model.geom_contype[c.geomId] = 1;
    this.data.ctrl[6] = GRIP_OPEN;
  }

  private carryCookies() {
    for (let i = 0; i < POOL; i++) {
      const c = this.cookies[i];
      const p = this.cookiePosition(i);
      if (c.state === "idle") this.place(c, [PARK_X + i * 0.08, 0, COOKIE.halfHeight]);
      else if (c.state === "held") this.place(c, this.graspPosition());
      else if (c.state === "belt" || c.state === "missed") {
        const onBelt = Math.abs(p[0] - BELT.x) <= BELT.halfWidth && p[2] < PICK_Z + 0.006 && p[2] > BELT.top;
        if (onBelt) {
          this.data.qvel[c.vadr] = 0;
          this.data.qvel[c.vadr + 1] = -this.params.speed;
        }
        const gone = p[1] < BELT.yEnd || p[2] < BELT.top - 0.01;
        // A cookie the arm never got to counts as missed once it is past the arm's reach.
        if (c.state === "belt" && (gone || (!c.tried && p[1] < WINDOW.min))) this.miss(c);
        if (gone) c.state = "done";
      } else if (c.state === "falling" && p[2] < BOX.height) {
        const box = BOXES[flavourOf(i)];
        const inside = Math.abs(p[0] - box.x) < BOX.half && Math.abs(p[1] - box.y) < BOX.half;
        if (inside) this.score.sorted++;
        else this.score.wrong++;
        c.state = "done";
      }
    }
  }

  /** Advance the simulation by `seconds` of sim time. */
  step(seconds: number) {
    const steps = Math.round(seconds / TIMESTEP);
    for (let n = 0; n < steps; n++) {
      this.spawn();
      this.control();
      this.carryCookies();
      this.mj.mj_step(this.model, this.data);
      this.time += TIMESTEP;
      this.sinceSpawn += this.params.speed * TIMESTEP;
      this.beltTravel += this.params.speed * TIMESTEP;
    }
  }

  dispose() {
    this.ik.delete();
    this.data.delete();
  }
}

import type { MainModule, MjData, MjModel } from "@mujoco/mujoco";
import { solve } from "./linalg";

export type Vec3 = [number, number, number];
const ARM_JOINTS = 6;
/** Elbow-up pose with the gripper pointing down over the belt: the starting guess for every solve. */
export const SEED = [0, 1.1, 1.1, -1.1, 0, 0];

/** Damped least squares on a scratch MjData: grasp site at `target`, gripper pointing straight down. */
export class IkSolver {
  private data: MjData;
  private jacp;
  private jacr;
  readonly site: number;

  constructor(private mj: MainModule, private model: MjModel) {
    this.data = new mj.MjData(model);
    this.jacp = new mj.DoubleBuffer(3 * model.nv);
    this.jacr = new mj.DoubleBuffer(3 * model.nv);
    this.site = mj.mj_name2id(model, mj.mjtObj.mjOBJ_SITE.value, "grasp_site");
  }

  solve(target: Vec3, seed: number[] = SEED): { q: number[]; error: number } {
    const { mj, model, data, site } = this;
    const q = [...seed];
    // Point the base at the target first so the solve starts on the right side.
    q[0] = Math.atan2(target[1], target[0]);
    let error = Infinity;
    for (let iter = 0; iter < 80; iter++) {
      for (let i = 0; i < ARM_JOINTS; i++) data.qpos[i] = q[i];
      mj.mj_kinematics(model, data);
      mj.mj_comPos(model, data);
      const p = data.site_xpos;
      const m = data.site_xmat;
      const z = [m[9 * site + 2], m[9 * site + 5], m[9 * site + 8]];
      const e = [
        target[0] - p[3 * site],
        target[1] - p[3 * site + 1],
        target[2] - p[3 * site + 2],
        // cross(z, down) turns the approach axis towards -z
        -z[1] * 0.3,
        z[0] * 0.3,
        0,
      ];
      error = Math.hypot(e[0], e[1], e[2]);
      if (error < 0.001 && Math.hypot(e[3], e[4]) < 0.01) break;
      mj.mj_jacSite(model, data, this.jacp, this.jacr, site);
      const jp = this.jacp.GetView();
      const jr = this.jacr.GetView();
      const J: number[][] = [];
      for (let r = 0; r < 3; r++) J.push(Array.from({ length: ARM_JOINTS }, (_, c) => jp[r * model.nv + c]));
      for (let r = 0; r < 3; r++) J.push(Array.from({ length: ARM_JOINTS }, (_, c) => jr[r * model.nv + c] * 0.3));
      const JJt = J.map((a, i) => J.map((b, j) => a.reduce((s, v, k) => s + v * b[k], 0) + (i === j ? 1e-4 : 0)));
      const y = solve(JJt, e);
      for (let c = 0; c < ARM_JOINTS; c++) {
        const dq = J.reduce((s, row, r) => s + row[c] * y[r], 0);
        const lo = model.jnt_range[2 * c];
        const hi = model.jnt_range[2 * c + 1];
        q[c] = Math.min(hi, Math.max(lo, q[c] + Math.max(-0.2, Math.min(0.2, dq))));
      }
    }
    return { q, error };
  }

  delete() {
    this.data.delete();
    this.jacp.delete();
    this.jacr.delete();
  }
}

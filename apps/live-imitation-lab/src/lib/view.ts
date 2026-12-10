import { L1, L2, SUCCESS_RADIUS, forwardKinematics, type Vec } from "./arm";
import type { EpisodeRec, Segment, Snapshot, Who } from "./session";

export const WHO_COLOR: Record<Who, string> = {
  demo: "#3b82f6",
  policy: "#10b981",
  takeover: "#f59e0b",
  reset: "#a1a1aa",
};

export const WHO_LABEL: Record<Who, string> = {
  demo: "Human demo",
  policy: "Policy",
  takeover: "Human takeover",
  reset: "Reset",
};

export interface ArmView {
  q1: number;
  q2: number;
  target: Vec;
  hand: Vec | null;
  who: Who | null;
}

export interface PanelView {
  t: number;
  snap: Snapshot | null;
  segments: Segment[];
  episodes: EpisodeRec[];
  firstDemoAt: number | null;
  firstAutoSuccessAt: number | null;
}

/** World view: x in [-2.1, 2.1], base near the bottom. */
export function makeTransform(w: number, h: number) {
  const scale = w / 4.2;
  const ox = w / 2;
  const oy = h * 0.9;
  return {
    scale,
    toScreen: (p: Vec) => ({ x: ox + p.x * scale, y: oy - p.y * scale }),
    toWorld: (x: number, y: number): Vec => ({ x: (x - ox) / scale, y: (oy - y) / scale }),
  };
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  arm: ArmView,
  trail: { p: Vec; who: Who | null }[],
  dark: boolean,
) {
  const T = makeTransform(w, h);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = dark ? "#0a0a0a" : "#fafafa";
  ctx.fillRect(0, 0, w, h);

  // reach envelope and grid
  ctx.strokeStyle = dark ? "#262626" : "#e5e5e5";
  ctx.lineWidth = 1;
  const base = T.toScreen({ x: 0, y: 0 });
  for (const r of [0.5, 1.0, 1.5]) {
    ctx.beginPath();
    ctx.arc(base.x, base.y, r * T.scale, Math.PI, 2 * Math.PI);
    ctx.stroke();
  }
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(base.x, base.y, (L1 + L2) * T.scale, Math.PI, 2 * Math.PI);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(0, base.y);
  ctx.lineTo(w, base.y);
  ctx.stroke();

  // target
  const tg = T.toScreen(arm.target);
  ctx.fillStyle = "rgba(239,68,68,0.15)";
  ctx.strokeStyle = "#ef4444";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(tg.x, tg.y, SUCCESS_RADIUS * T.scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(tg.x, tg.y, 3, 0, Math.PI * 2);
  ctx.fillStyle = "#ef4444";
  ctx.fill();

  // tip trail colored by who moved the arm
  for (let i = 1; i < trail.length; i++) {
    const a = T.toScreen(trail[i - 1].p);
    const b = T.toScreen(trail[i].p);
    const who = trail[i].who;
    ctx.strokeStyle = who ? WHO_COLOR[who] : dark ? "#525252" : "#d4d4d4";
    ctx.globalAlpha = (i / trail.length) * 0.8;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // arm
  const { elbow, tip } = forwardKinematics(arm.q1, arm.q2);
  const e = T.toScreen(elbow);
  const t = T.toScreen(tip);
  const color = arm.who ? WHO_COLOR[arm.who] : dark ? "#a3a3a3" : "#525252";
  ctx.lineCap = "round";
  ctx.strokeStyle = dark ? "#e5e5e5" : "#262626";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(e.x, e.y);
  ctx.lineTo(t.x, t.y);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.stroke();
  for (const [p, r] of [
    [base, 10],
    [e, 7],
  ] as const) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = dark ? "#fafafa" : "#171717";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(t.x, t.y, 9, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = dark ? "#fafafa" : "#171717";
  ctx.lineWidth = 2;
  ctx.stroke();

  // the person's hand
  if (arm.hand) {
    const hp = T.toScreen(arm.hand);
    ctx.strokeStyle = arm.who === "takeover" ? WHO_COLOR.takeover : WHO_COLOR.demo;
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(hp.x, hp.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(hp.x, hp.y, 12, 0, Math.PI * 2);
    ctx.stroke();
  }
}

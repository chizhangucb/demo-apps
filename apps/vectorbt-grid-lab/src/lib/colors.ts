import type { Cell } from "./sweep";
import type { Stats } from "./backtest";

export type Metric = "return" | "sharpe" | "excess";

export const METRICS: { id: Metric; label: string; unit: string }[] = [
  { id: "return", label: "Total return", unit: "%" },
  { id: "sharpe", label: "Sharpe", unit: "" },
  { id: "excess", label: "Vs buy and hold", unit: "pp" },
];

export function metricValue(c: Stats, metric: Metric, bh: Stats): number {
  if (metric === "return") return c.totalReturn * 100;
  if (metric === "sharpe") return c.sharpe;
  return (c.totalReturn - bh.totalReturn) * 100;
}

export function fmtMetric(v: number, metric: Metric): string {
  if (metric === "sharpe") return v.toFixed(2);
  return `${v >= 0 ? "+" : ""}${v.toFixed(1)}${metric === "excess" ? " pp" : "%"}`;
}

const PAPER: [number, number, number] = [244, 240, 230];
const POS: [number, number, number] = [15, 118, 110]; // teal
const NEG: [number, number, number] = [180, 71, 47]; // clay

/** Diverging colour: 0 is paper, +max is teal, -max is clay. */
export function color(v: number, maxAbs: number): string {
  const t = maxAbs > 0 ? Math.max(-1, Math.min(1, v / maxAbs)) : 0;
  const target = t >= 0 ? POS : NEG;
  const a = Math.pow(Math.abs(t), 0.85);
  const c = PAPER.map((p, i) => Math.round(p + (target[i] - p) * a));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function scaleMax(cells: Cell[], metric: Metric, bh: Stats): number {
  let m = 0;
  for (const c of cells) m = Math.max(m, Math.abs(metricValue(c, metric, bh)));
  return m;
}

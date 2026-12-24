export type Measure = "variance" | "cvar" | "mdd";
export type Objective = "minrisk" | "maxsharpe";

export type Point = { risk: number; ret: number; ratio: number | null; w: number[] };

export type Result = {
  ok: true;
  source: "live" | "scripted";
  tickers: string[];
  measure: Measure;
  objective: Objective;
  chosen: "minrisk" | "maxsharpe";
  riskLabel: string;
  riskUnit: string;
  minRisk: Point;
  maxSharpe: Point;
  frontier: Point[];
  assets: { ticker: string; risk: number; ret: number }[];
  meta: { asOf: string; from: string; days: number; riskFree: number; solver: string; ms: number };
};

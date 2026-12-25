import { buyAndHold, movingAverage, runPair, simpleReturns, type MaType, type Side, type Stats } from "./backtest";

export const FAST_MIN = 2;
export const FAST_MAX = 40;
export const SLOW_MIN = 5;
export const SLOW_MAX = 120;

export interface Cell extends Stats {
  fast: number;
  slow: number;
}

export interface SweepResult {
  cells: Cell[]; // every pair with fast < slow
  byKey: Map<number, Cell>;
  buyHold: Stats;
  ms: number;
}

export const pairKey = (fast: number, slow: number) => fast * 1000 + slow;

export function gridPairs(): [number, number][] {
  const pairs: [number, number][] = [];
  for (let f = FAST_MIN; f <= FAST_MAX; f++)
    for (let s = Math.max(SLOW_MIN, f + 1); s <= SLOW_MAX; s++) pairs.push([f, s]);
  return pairs;
}

/** Backtest every fast/slow pair in one go. Each moving average is computed once and reused. */
export function sweep(close: ArrayLike<number>, type: MaType, side: Side, feeBps: number): SweepResult {
  const t0 = performance.now();
  const rets = simpleReturns(close);
  const mas = new Map<number, Float64Array>();
  for (let n = FAST_MIN; n <= SLOW_MAX; n++) mas.set(n, movingAverage(close, n, type));
  const cells: Cell[] = [];
  const byKey = new Map<number, Cell>();
  for (const [f, s] of gridPairs()) {
    const r = runPair(rets, mas.get(f)!, mas.get(s)!, side, feeBps);
    const cell: Cell = { fast: f, slow: s, totalReturn: r.totalReturn, sharpe: r.sharpe, maxDrawdown: r.maxDrawdown, trades: r.trades };
    cells.push(cell);
    byKey.set(pairKey(f, s), cell);
  }
  return { cells, byKey, buyHold: buyAndHold(close).stats, ms: performance.now() - t0 };
}

// Moving-average crossover backtest. Written from scratch for this demo (the idea, a full
// parameter grid at once, comes from vectorbt; no vectorbt code is used).

export type MaType = "sma" | "ema";
export type Side = "long" | "longshort";

export interface Stats {
  totalReturn: number; // 0.25 = +25%
  sharpe: number; // annualized, 252 days, zero risk-free
  maxDrawdown: number; // positive fraction, 0.3 = -30% peak to trough
  trades: number; // position changes
}

export const TRADING_DAYS = 252;

/** Moving average with NaN for the warm-up (first n-1 bars). EMA is seeded with the SMA of the first n bars. */
export function movingAverage(close: ArrayLike<number>, n: number, type: MaType): Float64Array {
  const len = close.length;
  const out = new Float64Array(len).fill(NaN);
  if (n < 1 || n > len) return out;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += close[i];
  out[n - 1] = sum / n;
  if (type === "sma") {
    for (let i = n; i < len; i++) {
      sum += close[i] - close[i - n];
      out[i] = sum / n;
    }
  } else {
    const a = 2 / (n + 1);
    for (let i = n; i < len; i++) out[i] = a * close[i] + (1 - a) * out[i - 1];
  }
  return out;
}

export function simpleReturns(close: ArrayLike<number>): Float64Array {
  const r = new Float64Array(close.length);
  for (let i = 1; i < close.length; i++) r[i] = close[i] / close[i - 1] - 1;
  return r;
}

/** Target position held during bar t, decided on the close of bar t-1 (no look ahead). */
export function positionAt(fast: Float64Array, slow: Float64Array, t: number, side: Side): number {
  if (t < 1) return 0;
  const f = fast[t - 1];
  const s = slow[t - 1];
  if (Number.isNaN(f) || Number.isNaN(s)) return 0;
  if (f > s) return 1;
  return side === "longshort" ? -1 : 0;
}

export interface PairRun extends Stats {
  equity?: Float64Array;
  position?: Int8Array;
}

/** One pass over the bars for one (fast, slow) pair. Pass keepSeries to also get equity and positions. */
export function runPair(
  rets: Float64Array,
  fast: Float64Array,
  slow: Float64Array,
  side: Side,
  feeBps: number,
  keepSeries = false,
): PairRun {
  const n = rets.length;
  const fee = feeBps / 10000;
  const equity = keepSeries ? new Float64Array(n) : undefined;
  const position = keepSeries ? new Int8Array(n) : undefined;
  let eq = 1;
  let peak = 1;
  let maxDd = 0;
  let prev = 0;
  let trades = 0;
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  if (equity) equity[0] = 1;
  for (let t = 1; t < n; t++) {
    const pos = positionAt(fast, slow, t, side);
    const turnover = Math.abs(pos - prev);
    if (turnover > 0) trades++;
    const r = pos * rets[t] - fee * turnover;
    eq *= 1 + r;
    if (eq > peak) peak = eq;
    const dd = 1 - eq / peak;
    if (dd > maxDd) maxDd = dd;
    sum += r;
    sumSq += r * r;
    count++;
    prev = pos;
    if (equity) equity[t] = eq;
    if (position) position[t] = pos;
  }
  const mean = count ? sum / count : 0;
  const variance = count > 1 ? (sumSq - count * mean * mean) / (count - 1) : 0;
  const sd = Math.sqrt(Math.max(variance, 0));
  const sharpe = sd > 1e-12 ? (mean / sd) * Math.sqrt(TRADING_DAYS) : 0;
  return { totalReturn: eq - 1, sharpe, maxDrawdown: maxDd, trades, equity, position };
}

export function buyAndHold(close: ArrayLike<number>): { equity: Float64Array; stats: Stats } {
  const n = close.length;
  const equity = new Float64Array(n);
  const rets = simpleReturns(close);
  let peak = 1;
  let maxDd = 0;
  let sum = 0;
  let sumSq = 0;
  for (let t = 0; t < n; t++) {
    equity[t] = close[t] / close[0];
    if (equity[t] > peak) peak = equity[t];
    maxDd = Math.max(maxDd, 1 - equity[t] / peak);
    if (t > 0) {
      sum += rets[t];
      sumSq += rets[t] * rets[t];
    }
  }
  const count = n - 1;
  const mean = count ? sum / count : 0;
  const sd = Math.sqrt(Math.max(count > 1 ? (sumSq - count * mean * mean) / (count - 1) : 0, 0));
  return {
    equity,
    stats: {
      totalReturn: equity[n - 1] - 1,
      sharpe: sd > 1e-12 ? (mean / sd) * Math.sqrt(TRADING_DAYS) : 0,
      maxDrawdown: maxDd,
      trades: 0,
    },
  };
}

/** Convenience: backtest one pair from raw closes. */
export function backtestPair(
  close: ArrayLike<number>,
  fastN: number,
  slowN: number,
  type: MaType,
  side: Side,
  feeBps: number,
): PairRun {
  return runPair(
    simpleReturns(close),
    movingAverage(close, fastN, type),
    movingAverage(close, slowN, type),
    side,
    feeBps,
    true,
  );
}

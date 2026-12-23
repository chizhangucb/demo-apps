export function sma(closes: number[], period: number): number | null {
  if (closes.length < period) return null;
  let s = 0;
  for (let i = closes.length - period; i < closes.length; i++) s += closes[i];
  return s / period;
}

/** Wilder RSI over the whole series. */
export function rsi(closes: number[], period = 14): number | null {
  if (closes.length <= period) return null;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(d, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-d, 0)) / period;
  }
  if (avgLoss === 0) return 100;
  return 100 - 100 / (1 + avgGain / avgLoss);
}

/** Return over the last `bars` bars, in percent. */
export function returnPct(closes: number[], bars: number): number | null {
  if (closes.length <= bars) return null;
  const prev = closes[closes.length - 1 - bars];
  return (closes[closes.length - 1] / prev - 1) * 100;
}

/** Annualised volatility of daily log returns over the last `bars` bars, in percent. */
export function volatilityPct(closes: number[], bars = 30): number | null {
  if (closes.length <= bars) return null;
  const rets: number[] = [];
  for (let i = closes.length - bars; i < closes.length; i++) rets.push(Math.log(closes[i] / closes[i - 1]));
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const v = rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (rets.length - 1);
  return Math.sqrt(v) * Math.sqrt(252) * 100;
}

/** Largest peak to trough fall, in percent (a negative number or 0). */
export function maxDrawdownPct(closes: number[]): number {
  let peak = -Infinity;
  let worst = 0;
  for (const c of closes) {
    if (c > peak) peak = c;
    worst = Math.min(worst, (c / peak - 1) * 100);
  }
  return worst;
}

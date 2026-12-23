/** Simple moving average. Entry i uses only closes[0..i]: no look ahead. */
export function sma(closes: number[], period: number): (number | null)[] {
  const out: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < closes.length; i++) {
    sum += closes[i];
    if (i >= period) sum -= closes[i - period];
    out.push(period > 0 && i >= period - 1 ? sum / period : null);
  }
  return out;
}

export const pct = (v: number, digits = 1) => `${v.toFixed(digits)}%`;

export function ratio(v: number | null): string {
  return v == null ? "n/a" : v.toFixed(2);
}

export function weightPct(w: number): string {
  return w < 0.0005 ? "0%" : `${(w * 100).toFixed(1)}%`;
}

/** Round axis ticks: about `count` steps over [lo, hi] on a 1, 2, 5 grid. */
export function niceTicks(lo: number, hi: number, count = 5): number[] {
  const span = hi - lo || 1;
  const raw = span / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  const step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * pow;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out;
}

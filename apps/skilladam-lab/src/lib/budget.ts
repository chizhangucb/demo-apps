/**
 * The edit budget: our own functional analogue of a second moment (not the paper's formula).
 * It tracks how steady the recent per-task gains are. Steady gains allow a bigger edit next round,
 * noisy gains shrink it. Measured in changed lines (added plus removed).
 */
export const BETA = 0.6;
export const MIN_BUDGET = 2;
export const MAX_BUDGET = 16;
export const START_BUDGET = 8;

export interface Moments {
  gain: number;
  vol: number;
}

export function mean(xs: number[]): number {
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0;
}

export function std(xs: number[]): number {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
}

/** Fold one round's per-task score changes into the running (history-weighted) gain and volatility. */
export function updateMoments(prev: Moments | null, deltas: number[]): Moments {
  const g = mean(deltas);
  const v = std(deltas);
  if (!prev) return { gain: g, vol: v };
  return { gain: BETA * prev.gain + (1 - BETA) * g, vol: BETA * prev.vol + (1 - BETA) * v };
}

export function budgetFrom(m: Moments | null): number {
  if (!m) return START_BUDGET;
  const snr = Math.max(0, m.gain) / (m.vol + 0.04);
  return Math.max(MIN_BUDGET, Math.min(MAX_BUDGET, Math.round(2 + 8 * snr)));
}

export function budgetReason(m: Moments | null, budget: number): string {
  if (!m) return `No history yet, so the starting budget of ${budget} lines.`;
  const snr = Math.max(0, m.gain) / (m.vol + 0.04);
  if (snr >= 1) return `Gains are steady (average ${m.gain.toFixed(2)}, spread ${m.vol.toFixed(2)}), so the budget grows to ${budget} lines.`;
  if (snr >= 0.5) return `Gains are real but uneven (average ${m.gain.toFixed(2)}, spread ${m.vol.toFixed(2)}), so ${budget} lines.`;
  return `Gains are small or noisy (average ${m.gain.toFixed(2)}, spread ${m.vol.toFixed(2)}), so the budget shrinks to ${budget} lines.`;
}

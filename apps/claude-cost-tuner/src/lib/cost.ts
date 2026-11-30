import { PRICING, type Rates } from "@/data/pricing";

/** The four usage meters, summed over every API call in a turn. */
export interface Meters {
  cacheRead: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
  uncachedInput: number;
  output: number;
}

export const ZERO: Meters = { cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0, uncachedInput: 0, output: 0 };

export function addMeters(a: Meters, b: Meters): Meters {
  return {
    cacheRead: a.cacheRead + b.cacheRead,
    cacheWrite5m: a.cacheWrite5m + b.cacheWrite5m,
    cacheWrite1h: a.cacheWrite1h + b.cacheWrite1h,
    uncachedInput: a.uncachedInput + b.uncachedInput,
    output: a.output + b.output,
  };
}

interface UsageLike {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  cache_creation?: { ephemeral_5m_input_tokens?: number; ephemeral_1h_input_tokens?: number } | null;
}

/** Map an API `usage` object onto the meters. Unsplit cache writes count as 5-minute writes (the default TTL). */
export function metersFromUsage(u: UsageLike): Meters {
  const w1h = u.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  const w5m = u.cache_creation ? (u.cache_creation.ephemeral_5m_input_tokens ?? 0) : (u.cache_creation_input_tokens ?? 0);
  return {
    cacheRead: u.cache_read_input_tokens ?? 0,
    cacheWrite5m: w5m,
    cacheWrite1h: w1h,
    uncachedInput: u.input_tokens,
    output: u.output_tokens,
  };
}

export function costUsd(m: Meters, rates: Rates = PRICING.perMTok): number {
  return (
    (m.cacheRead * rates.cacheRead +
      m.cacheWrite5m * rates.cacheWrite5m +
      m.cacheWrite1h * rates.cacheWrite1h +
      m.uncachedInput * rates.input +
      m.output * rates.output) /
    1_000_000
  );
}

export function totalInput(m: Meters): number {
  return m.cacheRead + m.cacheWrite5m + m.cacheWrite1h + m.uncachedInput;
}

/** Cache hit rate: cache reads over all input tokens. */
export function hitRate(m: Meters): number {
  const t = totalInput(m);
  return t === 0 ? 0 : m.cacheRead / t;
}

export function fmtUsd(n: number): string {
  if (n === 0) return "$0";
  if (n < 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toFixed(3)}`;
}

import type { Bar } from "./types";

const SYMBOL = /^[A-Z][A-Z.\-]{0,9}$/;

export function normalizeSymbol(raw: string | null | undefined): string | null {
  const s = (raw ?? "").trim().toUpperCase();
  return SYMBOL.test(s) ? s : null;
}

type YahooChart = {
  chart?: {
    result?: Array<{
      timestamp?: number[];
      meta?: { gmtoffset?: number };
      indicators?: {
        quote?: Array<{
          open?: (number | null)[];
          high?: (number | null)[];
          low?: (number | null)[];
          close?: (number | null)[];
          volume?: (number | null)[];
        }>;
      };
    }>;
  };
};

/** Turn Yahoo's chart payload into bars. Rows with a null price are dropped. */
export function parseYahoo(json: unknown): Bar[] {
  const r = (json as YahooChart)?.chart?.result?.[0];
  const q = r?.indicators?.quote?.[0];
  const ts = r?.timestamp;
  if (!r || !q || !ts) return [];
  const offset = r.meta?.gmtoffset ?? 0;
  const out: Bar[] = [];
  for (let i = 0; i < ts.length; i++) {
    const open = q.open?.[i];
    const high = q.high?.[i];
    const low = q.low?.[i];
    const close = q.close?.[i];
    if (open == null || high == null || low == null || close == null) continue;
    const time = new Date((ts[i] + offset) * 1000).toISOString().slice(0, 10);
    if (out.length && out[out.length - 1].time === time) continue;
    out.push({
      time,
      open: round(open),
      high: round(high),
      low: round(low),
      close: round(close),
      volume: q.volume?.[i] ?? 0,
    });
  }
  return out;
}

function round(n: number) {
  return Math.round(n * 100) / 100;
}

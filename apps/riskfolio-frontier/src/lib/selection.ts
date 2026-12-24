import type { Measure, Objective, Result } from "./types";

export const PRESETS = ["AAPL", "MSFT", "NVDA", "AMZN", "JPM", "XOM", "JNJ", "KO", "GLD", "TLT", "VNQ", "EEM"];
export const NAMES: Record<string, string> = {
  AAPL: "Apple", MSFT: "Microsoft", NVDA: "Nvidia", AMZN: "Amazon", JPM: "JPMorgan", XOM: "Exxon",
  JNJ: "Johnson & Johnson", KO: "Coca-Cola", GLD: "Gold ETF", TLT: "20y Treasury ETF", VNQ: "Real estate ETF", EEM: "Emerging mkts ETF",
};
export const DEFAULT_SELECTION = ["AAPL", "MSFT", "JPM", "XOM", "GLD", "TLT"];
export const MIN_ASSETS = 5;
export const MAX_ASSETS = 8;

export const MEASURES: { id: Measure; label: string }[] = [
  { id: "variance", label: "Variance" },
  { id: "cvar", label: "CVaR" },
  { id: "mdd", label: "Max drawdown" },
];
export const OBJECTIVES: { id: Objective; label: string }[] = [
  { id: "minrisk", label: "Min risk" },
  { id: "maxsharpe", label: "Max Sharpe" },
];

export function isValidSelection(sel: string[]): boolean {
  return sel.length >= MIN_ASSETS && sel.length <= MAX_ASSETS && new Set(sel).size === sel.length && sel.every((t) => PRESETS.includes(t));
}

/** Toggle a ticker: removing always works, adding stops at the maximum. Keeps preset order. */
export function toggleTicker(sel: string[], t: string): string[] {
  if (sel.includes(t)) return sel.filter((x) => x !== t);
  if (sel.length >= MAX_ASSETS) return sel;
  return PRESETS.filter((p) => p === t || sel.includes(p));
}

export function selectionHint(sel: string[]): string {
  if (sel.length < MIN_ASSETS) return `Pick ${MIN_ASSETS - sel.length} more (need ${MIN_ASSETS} to ${MAX_ASSETS})`;
  if (sel.length >= MAX_ASSETS) return `${sel.length} picked, the maximum`;
  return `${sel.length} picked (${MIN_ASSETS} to ${MAX_ASSETS})`;
}

export function chosenWeights(r: Result): { ticker: string; w: number }[] {
  const p = r.chosen === "minrisk" ? r.minRisk : r.maxSharpe;
  return r.tickers.map((ticker, i) => ({ ticker, w: p.w[i] })).sort((a, b) => b.w - a.w);
}

export const scriptedKey = (m: Measure, o: Objective) => `${m}:${o}`;

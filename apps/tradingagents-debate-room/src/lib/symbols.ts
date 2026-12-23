export const SYMBOL_RE = /^[A-Z.\-]{1,10}$/;

export function normalizeSymbol(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().toUpperCase();
  return SYMBOL_RE.test(s) ? s : null;
}

export const SAMPLE_TICKERS = ["NVDA", "AAPL", "TSLA", "KO", "SPY"] as const;
export const NAMES: Record<string, string> = {
  NVDA: "NVIDIA",
  AAPL: "Apple",
  TSLA: "Tesla",
  KO: "Coca-Cola",
  SPY: "SPDR S&P 500 ETF",
};

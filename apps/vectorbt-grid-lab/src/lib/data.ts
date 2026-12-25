import raw from "../../data/prices.json";

export interface Series {
  dates: string[];
  close: number[];
}
export const PRICES = raw as unknown as { asOf: string; source: string; tickers: Record<string, Series> };
export const TICKERS = Object.keys(PRICES.tickers);

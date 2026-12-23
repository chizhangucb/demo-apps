export interface Snapshot {
  ticker: string;
  name: string;
  asOf: string; // date of the last bar
  fetchedAt: string;
  source: string;
  close: number;
  ret1m: number;
  ret3m: number;
  ret1y: number;
  high52: number;
  low52: number;
  sma50: number;
  sma200: number;
  rsi14: number;
  vol30: number;
  maxDrawdown1y: number;
}

export type Rating = "BUY" | "HOLD" | "SELL";

export type RoleId =
  | "market"
  | "quant"
  | "fundamentals"
  | "news"
  | "sentiment"
  | "bull"
  | "bear"
  | "bull2"
  | "trader"
  | "risk_aggressive"
  | "risk_conservative"
  | "risk_neutral"
  | "pm";

export interface Memo {
  rating: Rating;
  thesis: string;
  reasons: string[];
  changeMyMind: string;
  size: string;
}

export interface Turn {
  role: RoleId;
  text: string;
  /** Present on the portfolio manager turn only. */
  memo?: Memo;
}

export type Mode = "live" | "scripted";

export type Bar = {
  time: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type BarsResponse = {
  ticker: string;
  source: "live" | "sample";
  fetchedAt: string;
  note?: string;
  bars: Bar[];
};

export type Marker = { side: "buy" | "sell"; time: string; price: number };

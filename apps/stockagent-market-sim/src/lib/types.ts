export const CHARACTERS = ["conservative", "aggressive", "balanced", "growth"] as const;
export type Character = (typeof CHARACTERS)[number];

export const CHARACTER_LABEL: Record<Character, string> = {
  conservative: "Conservative",
  aggressive: "Aggressive",
  balanced: "Balanced",
  growth: "Growth-oriented",
};

export const EVENTS = ["none", "rate-hike", "rate-cut", "earnings-miss", "earnings-beat"] as const;
export type EventKind = (typeof EVENTS)[number];

export type Mix = Record<Character, number>;

export interface Config {
  mix: Mix;
  event: EventKind;
  /** 1-based day the news lands. */
  eventDay: number;
  seed: number;
  days: number;
  sessionsPerDay: number;
  /**
   * "belief": scripted traders get a character-scaled shock to their fair-value belief.
   * "news": the headline is only posted on the forum and in the prompt (live Claude run).
   */
  eventMode: "belief" | "news";
}

export interface Order {
  trader: number;
  side: "buy" | "sell";
  price: number;
  qty: number;
}

export interface Trade {
  day: number;
  session: number;
  price: number;
  qty: number;
  buyer: number;
  seller: number;
}

export interface Post {
  day: number;
  /** -1 is the wire: the news bulletin, not a trader. */
  trader: number;
  character: Character | "wire";
  text: string;
  /** -1 (bearish) to +1 (bullish). */
  sentiment: number;
}

export interface TraderState {
  id: number;
  character: Character;
  cash: number;
  shares: number;
  /** Fair value the trader started with. */
  base: number;
  /** Current shift of belief from base, as a fraction. */
  shift: number;
}

export interface DayRecord {
  day: number;
  open: number;
  close: number;
  volume: number;
  posts: Post[];
}

export interface RunResult {
  config: Config;
  startPrice: number;
  /** One price per session, in order (days x sessions). */
  sessionPrices: number[];
  days: DayRecord[];
  trades: Trade[];
  traders: TraderState[];
  /** Wealth per trader at the final price. */
  wealth: number[];
  finalPrice: number;
  totalVolume: number;
  source: "scripted" | "claude";
}

import { chatter, HEADLINE, PROFILES, SHOCKS } from "./characters";
import { rngFor } from "./rng";
import { CHARACTERS, type Config, type DayRecord, type Mix, type Order, type Post, type RunResult, type Trade, type TraderState } from "./types";

export const START_PRICE = 100;
export const START_CASH = 10_000;
export const START_SHARES = 100;
export const DEFAULT_TRADERS = 24;
/** How strongly a trader leans its position on the gap between belief and price. */
const SENSITIVITY = 12;
const HALF_SPREAD = 0.002;

const r2 = (x: number) => Math.round(x * 100) / 100;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export function mixTotal(mix: Mix): number {
  return CHARACTERS.reduce((s, c) => s + mix[c], 0);
}

/** Scale a mix to exactly `total` traders (largest remainder), keeping the shares as close as possible. */
export function scaleMix(mix: Mix, total: number): Mix {
  const sum = mixTotal(mix) || 1;
  const raw = CHARACTERS.map((c) => (mix[c] / sum) * total);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return Object.fromEntries(CHARACTERS.map((c, i) => [c, out[i]])) as Mix;
}

export function makeTraders(mix: Mix, seed: number): TraderState[] {
  const traders: TraderState[] = [];
  for (const c of CHARACTERS) {
    for (let k = 0; k < mix[c]; k++) {
      const id = traders.length;
      const draw = rngFor(seed, 7, id)();
      traders.push({ id, character: c, cash: START_CASH, shares: START_SHARES, base: r2(START_PRICE * (1 + (draw - 0.5) * 0.08)), shift: 0 });
    }
  }
  return traders;
}

/** What one trader sees when it decides, for scripted and live traders alike. */
export interface TraderView {
  id: number;
  character: TraderState["character"];
  cash: number;
  shares: number;
}

export interface SessionContext {
  day: number;
  session: number;
  price: number;
  recentPrices: number[];
  news: string | null;
  forum: Post[];
  traders: TraderView[];
}

/** Match one session's orders in a call auction: best bids against best asks at the midpoint of each pair. */
export function matchOrders(orders: Order[], day: number, session: number): Trade[] {
  const bids = orders.filter((o) => o.side === "buy").map((o) => ({ ...o }));
  const asks = orders.filter((o) => o.side === "sell").map((o) => ({ ...o }));
  // Stable sorts: ties keep arrival order.
  bids.sort((a, b) => b.price - a.price);
  asks.sort((a, b) => a.price - b.price);
  const trades: Trade[] = [];
  let i = 0;
  let j = 0;
  while (i < bids.length && j < asks.length && bids[i].price >= asks[j].price) {
    const qty = Math.min(bids[i].qty, asks[j].qty);
    trades.push({ day, session, price: r2((bids[i].price + asks[j].price) / 2), qty, buyer: bids[i].trader, seller: asks[j].trader });
    bids[i].qty -= qty;
    asks[j].qty -= qty;
    if (bids[i].qty === 0) i++;
    if (asks[j].qty === 0) j++;
  }
  return trades;
}

/** Keep an order the books can honour: no shorting, no borrowing, whole shares, a sane price. */
export function sanitizeOrder(o: Order, t: TraderState, refPrice: number): Order | null {
  if (!t || (o.side !== "buy" && o.side !== "sell")) return null;
  const price = r2(clamp(Number(o.price), refPrice * 0.8, refPrice * 1.2));
  if (!Number.isFinite(price) || price <= 0) return null;
  let qty = Math.floor(Number(o.qty));
  if (!Number.isFinite(qty) || qty <= 0) return null;
  qty = o.side === "buy" ? Math.min(qty, Math.floor(t.cash / price)) : Math.min(qty, t.shares);
  return qty > 0 ? { trader: t.id, side: o.side, price, qty } : null;
}

export class Market {
  readonly config: Config;
  readonly traders: TraderState[];
  price = START_PRICE;
  day = 0;
  readonly sessionPrices: number[] = [];
  readonly trades: Trade[] = [];
  readonly days: DayRecord[] = [];
  private forum: Post[] = [];
  private lastReturn = 0;
  private dayOpen = START_PRICE;
  private dayVolume = 0;
  private dayPrices: number[] = [START_PRICE];

  constructor(config: Config) {
    // Day numbers are integers: a fractional event day would never match and silently drop the news.
    this.config = { ...config, eventDay: Math.round(config.eventDay) };
    this.traders = makeTraders(config.mix, config.seed);
  }

  private get hasEvent() {
    return this.config.event !== "none";
  }

  /** The headline only exists on the event day. */
  news(): string | null {
    const { event, eventDay } = this.config;
    return event !== "none" && this.day === eventDay ? HEADLINE[event] : null;
  }

  /** Mean sentiment of yesterday's trader posts (the wire is not a trader). */
  private mood(): number {
    const posts = this.forum.filter((p) => p.trader >= 0);
    return posts.length ? posts.reduce((s, p) => s + p.sentiment, 0) / posts.length : 0;
  }

  startDay(): void {
    this.day += 1;
    this.dayOpen = this.price;
    this.dayVolume = 0;
    this.dayPrices = [this.price];
    const mood = this.mood();
    const fresh = this.news();
    for (const t of this.traders) {
      const p = PROFILES[t.character];
      const drift = (rngFor(this.config.seed, this.day, 4000, t.id)() * 2 - 1) * p.dailyNoise;
      t.shift = t.shift * p.persistence + p.forumWeight * mood + drift;
      if (fresh && this.config.eventMode === "belief" && this.config.event !== "none") t.shift += SHOCKS[this.config.event][t.character];
    }
    if (fresh) {
      const post: Post = { day: this.day, trader: -1, character: "wire", text: fresh, sentiment: 0 };
      this.forum = [...this.forum.filter((p) => p.day === this.day - 1), post];
    }
  }

  context(session: number): SessionContext {
    return {
      day: this.day,
      session,
      price: this.price,
      recentPrices: this.sessionPrices.slice(-8),
      news: this.news(),
      forum: this.forum.slice(-12),
      traders: this.traders.map((t) => ({ id: t.id, character: t.character, cash: r2(t.cash), shares: t.shares })),
    };
  }

  /** The scripted policy: one limit order per trader, or none. Draws are keyed by trader so the event cannot shift them. */
  scriptedOrders(session: number): Order[] {
    const orders: Order[] = [];
    for (const t of this.traders) {
      const rng = rngFor(this.config.seed, this.day, session, t.id);
      const noise = (rng() * 2 - 1) * PROFILES[t.character].noise;
      const p = PROFILES[t.character];
      const belief = t.base * (1 + t.shift);
      const target = belief * (1 + noise + p.momentum * this.lastReturn);
      const edge = (target - this.price) / this.price;
      const wealth = t.cash + t.shares * this.price;
      // Wanted position: the character's usual exposure, leaned toward or away from the stock by how cheap or dear it looks.
      const wantFrac = clamp(p.exposure * (1 + SENSITIVITY * edge), 0, 0.98);
      const gap = (wantFrac * wealth) / this.price - t.shares;
      if (Math.abs(gap * this.price) / wealth < p.threshold) continue;
      const side = gap > 0 ? "buy" : "sell";
      const lean = side === "buy" ? Math.max(edge, 0) : Math.min(edge, 0);
      const price = this.price * (1 + lean * p.eagerness + (side === "buy" ? HALF_SPREAD : -HALF_SPREAD));
      const qty = Math.max(1, Math.round(Math.abs(gap) * p.pace));
      const o = sanitizeOrder({ trader: t.id, side, price, qty }, t, this.price);
      if (o) orders.push(o);
    }
    // Arrival order is a seeded shuffle, so ties do not always favour trader 0.
    const shuffle = rngFor(this.config.seed, this.day, session, 9999);
    for (let i = orders.length - 1; i > 0; i--) {
      const k = Math.floor(shuffle() * (i + 1));
      [orders[i], orders[k]] = [orders[k], orders[i]];
    }
    return orders;
  }

  /** Clear a session: sanitize, match, move cash and shares, set the new price. */
  clear(session: number, raw: Order[]): Trade[] {
    const seen = new Set<number>();
    const orders: Order[] = [];
    for (const o of raw) {
      const t = this.traders[o.trader];
      if (!t || seen.has(o.trader)) continue;
      const clean = sanitizeOrder(o, t, this.price);
      if (clean) {
        orders.push(clean);
        seen.add(o.trader);
      }
    }
    const trades = matchOrders(orders, this.day, session);
    for (const tr of trades) {
      const cost = tr.price * tr.qty;
      this.traders[tr.buyer].cash -= cost;
      this.traders[tr.buyer].shares += tr.qty;
      this.traders[tr.seller].cash += cost;
      this.traders[tr.seller].shares -= tr.qty;
      this.dayVolume += tr.qty;
    }
    if (trades.length) this.price = trades[trades.length - 1].price;
    else if (orders.length) {
      // No cross: the quote still moves toward what the resting orders ask for, so a one-sided market re-prices.
      const bids = orders.filter((o) => o.side === "buy").map((o) => o.price);
      const asks = orders.filter((o) => o.side === "sell").map((o) => o.price);
      if (bids.length && asks.length) this.price = r2((Math.max(...bids) + Math.min(...asks)) / 2);
      else if (bids.length) this.price = Math.max(...bids);
      else this.price = Math.min(...asks);
    }
    this.trades.push(...trades);
    this.sessionPrices.push(this.price);
    this.dayPrices.push(this.price);
    return trades;
  }

  /** Close the day: every trader posts to the forum. Overrides carry live Claude posts. */
  endDay(overrides: Record<number, { text: string; sentiment: number }> = {}): DayRecord {
    const dayReturn = (this.price - this.dayOpen) / this.dayOpen;
    this.lastReturn = dayReturn;
    const fresh = this.news() !== null || (this.hasEvent && this.day === this.config.eventDay);
    const posts: Post[] = this.forum.filter((p) => p.trader < 0 && p.day === this.day);
    for (const t of this.traders) {
      const rng = rngFor(this.config.seed, this.day, 5000, t.id);
      const belief = t.base * (1 + t.shift);
      const raw = Math.tanh(((belief - this.price) / this.price) * 25 + dayReturn * 12 + (rng() * 2 - 1) * 0.25);
      const o = overrides[t.id];
      const sentiment = o ? clamp(o.sentiment, -1, 1) : raw;
      const text = o ? o.text : chatter(t.character, sentiment, this.config.event, fresh, rng());
      posts.push({ day: this.day, trader: t.id, character: t.character, text, sentiment: Math.round(sentiment * 100) / 100 });
    }
    this.forum = posts;
    const rec: DayRecord = { day: this.day, open: this.dayOpen, close: this.price, volume: this.dayVolume, posts };
    this.days.push(rec);
    return rec;
  }

  result(source: RunResult["source"]): RunResult {
    return {
      config: this.config,
      startPrice: START_PRICE,
      sessionPrices: this.sessionPrices,
      days: this.days,
      trades: this.trades,
      traders: this.traders.map((t) => ({ ...t })),
      wealth: this.traders.map((t) => r2(t.cash + t.shares * this.price)),
      finalPrice: this.price,
      totalVolume: this.trades.reduce((s, t) => s + t.qty, 0),
      source,
    };
  }
}

export function runScripted(config: Config): RunResult {
  const m = new Market(config);
  for (let d = 0; d < config.days; d++) {
    m.startDay();
    for (let s = 1; s <= config.sessionsPerDay; s++) m.clear(s, m.scriptedOrders(s));
    m.endDay();
  }
  return m.result("scripted");
}

import { describe, expect, test } from "bun:test";
import { compareRuns, runComparison } from "@/lib/compare";
import { Market, matchOrders, runScripted, sanitizeOrder, scaleMix, START_CASH, START_SHARES } from "@/lib/engine";
import type { Config } from "@/lib/types";

const cfg: Config = {
  mix: { conservative: 6, aggressive: 6, balanced: 6, growth: 6 },
  event: "rate-hike",
  eventDay: 10,
  seed: 42,
  days: 30,
  sessionsPerDay: 3,
  eventMode: "belief",
};

describe("order matching", () => {
  test("a crossing bid and ask trade at the midpoint", () => {
    const t = matchOrders(
      [
        { trader: 0, side: "buy", price: 102, qty: 5 },
        { trader: 1, side: "sell", price: 98, qty: 5 },
      ],
      1,
      1,
    );
    expect(t).toEqual([{ day: 1, session: 1, price: 100, qty: 5, buyer: 0, seller: 1 }]);
  });

  test("no cross means no trade", () => {
    const t = matchOrders(
      [
        { trader: 0, side: "buy", price: 99, qty: 5 },
        { trader: 1, side: "sell", price: 101, qty: 5 },
      ],
      1,
      1,
    );
    expect(t).toEqual([]);
  });

  test("partial fills walk the book, best prices first", () => {
    const t = matchOrders(
      [
        { trader: 0, side: "buy", price: 104, qty: 10 },
        { trader: 1, side: "buy", price: 101, qty: 4 },
        { trader: 2, side: "sell", price: 100, qty: 6 },
        { trader: 3, side: "sell", price: 103, qty: 6 },
      ],
      1,
      1,
    );
    expect(t.map((x) => [x.buyer, x.seller, x.qty, x.price])).toEqual([
      [0, 2, 6, 102],
      [0, 3, 4, 103.5],
    ]);
  });

  test("orders the books cannot honour are clamped or dropped", () => {
    const m = new Market(cfg);
    const t = m.traders[0];
    expect(sanitizeOrder({ trader: 0, side: "sell", price: 100, qty: 9999 }, t, 100)?.qty).toBe(START_SHARES);
    expect(sanitizeOrder({ trader: 0, side: "buy", price: 100, qty: 9999 }, t, 100)?.qty).toBe(START_CASH / 100);
    expect(sanitizeOrder({ trader: 0, side: "buy", price: 100, qty: 0 }, t, 100)).toBeNull();
    expect(sanitizeOrder({ trader: 0, side: "buy", price: 1e9, qty: 1 }, t, 100)?.price).toBe(120);
  });
});

describe("market", () => {
  test("cash and shares are conserved and nobody goes negative", () => {
    const m = new Market(cfg);
    const cash0 = m.traders.reduce((s, t) => s + t.cash, 0);
    const shares0 = m.traders.reduce((s, t) => s + t.shares, 0);
    for (let d = 0; d < cfg.days; d++) {
      m.startDay();
      for (let s = 1; s <= cfg.sessionsPerDay; s++) {
        m.clear(s, m.scriptedOrders(s));
        expect(m.traders.reduce((a, t) => a + t.cash, 0)).toBeCloseTo(cash0, 4);
        expect(m.traders.reduce((a, t) => a + t.shares, 0)).toBe(shares0);
        for (const t of m.traders) {
          expect(t.cash).toBeGreaterThanOrEqual(-1e-6);
          expect(t.shares).toBeGreaterThanOrEqual(0);
        }
      }
      m.endDay();
    }
  });

  test("the same seed gives the same run", () => {
    expect(runScripted(cfg).sessionPrices).toEqual(runScripted(cfg).sessionPrices);
    expect(runScripted(cfg).sessionPrices).not.toEqual(runScripted({ ...cfg, seed: 7 }).sessionPrices);
  });

  test("with no event the two runs are identical", () => {
    const c = runComparison({ ...cfg, event: "none" });
    expect(c.divergeDay).toBeNull();
    expect(c.maxGapPct).toBe(0);
  });

  test("with an event the runs match until the event day, then diverge", () => {
    const c = runComparison(cfg);
    for (let i = 0; i < cfg.eventDay - 1; i++) expect(c.withEvent.days[i].close).toBe(c.without.days[i].close);
    expect(c.divergeDay).not.toBeNull();
    expect(c.divergeDay!).toBeGreaterThanOrEqual(cfg.eventDay);
    expect(Math.abs(c.maxGapPct)).toBeGreaterThan(1);
  });

  test("a fractional event day is rounded, so the news still lands", () => {
    const c = runComparison({ ...cfg, eventDay: 10.5 });
    expect(c.withEvent.config.eventDay).toBe(11);
    expect(c.withEvent.days[10].posts.some((p) => p.character === "wire")).toBe(true);
    expect(c.divergeDay).not.toBeNull();
  });

  test("a rate hike pushes the price down and a rate cut pushes it up", () => {
    const hike = runComparison(cfg);
    const cut = runComparison({ ...cfg, event: "rate-cut" });
    expect(hike.maxGapPct).toBeLessThan(0);
    expect(cut.maxGapPct).toBeGreaterThan(0);
  });

  test("the forum has a wire post on the event day and a post per trader every day", () => {
    const r = runScripted(cfg);
    const day = r.days[cfg.eventDay - 1];
    expect(day.posts.some((p) => p.character === "wire")).toBe(true);
    for (const d of r.days) expect(d.posts.filter((p) => p.trader >= 0)).toHaveLength(24);
  });

  test("wealth by character adds up to the same total in both runs", () => {
    const c = compareRuns(runScripted(cfg), runScripted({ ...cfg, event: "none" }));
    const total = (w: number[], p: number) => w.reduce((a, b) => a + b, 0) / p;
    expect(c.withEvent.wealth.length).toBe(24);
    expect(total(c.withEvent.wealth, 1)).toBeCloseTo(24 * (START_CASH + START_SHARES * 100) + 24 * START_SHARES * (c.withEvent.finalPrice - 100), 0);
  });

  test("scaleMix keeps the total and the proportions", () => {
    const m = scaleMix({ conservative: 6, aggressive: 6, balanced: 6, growth: 6 }, 6);
    expect(Object.values(m).reduce((a, b) => a + b, 0)).toBe(6);
    expect(scaleMix({ conservative: 0, aggressive: 24, balanced: 0, growth: 0 }, 6).aggressive).toBe(6);
  });
});

describe("live run", () => {
  test("a fake Claude drives both branches, and bad orders are clamped by the books", async () => {
    const { runLive } = await import("@/lib/live");
    let calls = 0;
    const fake = async (_url: string, init: RequestInit) => {
      calls += 1;
      const input = JSON.parse(String(init.body)) as { traders: { id: number }[]; news: string | null };
      const decisions = input.traders.map((t) => ({
        id: t.id,
        action: t.id % 2 ? ("buy" as const) : ("sell" as const),
        price: 100 + (t.id % 2 ? 1 : -1) + (input.news ? -3 : 0),
        qty: 99999,
        post: `post ${t.id}`,
        sentiment: 0.5,
      }));
      return Response.json({ decisions, model: "fake", usage: { input: 1, output: 1 } });
    };
    const { comparison, meta } = await runLive(cfg, fake);
    expect(meta.calls).toBe(16);
    expect(calls).toBe(16);
    expect(comparison.withEvent.source).toBe("claude");
    expect(comparison.withEvent.days).toHaveLength(4);
    expect(comparison.withEvent.traders.every((t) => t.cash >= -1e-6 && t.shares >= 0)).toBe(true);
    expect(comparison.withEvent.days[1].posts.some((p) => p.character === "wire")).toBe(true);
    expect(comparison.without.days[1].posts.some((p) => p.character === "wire")).toBe(false);
  });

  test("the decide input is bounded and typed", async () => {
    const { cleanDecideInput } = await import("@/lib/validate");
    const ok = { day: 1, session: 1, price: 100, recentPrices: [100], news: null, forum: [], traders: [{ id: 0, character: "balanced", cash: 100, shares: 1 }] };
    expect(cleanDecideInput(ok)).not.toBeNull();
    expect(cleanDecideInput({ ...ok, traders: [{ id: 0, character: "wizard", cash: 1, shares: 1 }] })).toBeNull();
    expect(cleanDecideInput({ ...ok, traders: Array.from({ length: 9 }, (_, i) => ({ id: i, character: "balanced", cash: 1, shares: 1 })) })).toBeNull();
    expect(cleanDecideInput({ ...ok, price: -5 })).toBeNull();
    expect(cleanDecideInput({ ...ok, news: "x".repeat(900) })?.news).toHaveLength(300);
  });

  test("parseDecisions reads fenced JSON and ignores unknown traders", async () => {
    const { parseDecisions } = await import("@/server/claude");
    const d = parseDecisions('```json\n{"traders":[{"id":0,"action":"buy","price":"101","qty":3.7,"post":"hi","sentiment":4},{"id":9,"action":"sell"}]}\n```', [0, 1]);
    expect(d).toHaveLength(1);
    expect(d[0]).toMatchObject({ id: 0, action: "buy", price: 101, qty: 3, sentiment: 1 });
  });
});

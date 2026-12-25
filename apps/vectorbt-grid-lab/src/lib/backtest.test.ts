import { describe, expect, test } from "bun:test";
import { backtestPair, buyAndHold, movingAverage, positionAt, runPair, simpleReturns } from "./backtest";
import { gridPairs, pairKey, sweep } from "./sweep";

const close = [10, 11, 12, 11, 10, 9, 10, 12, 13, 12];

describe("moving averages", () => {
  test("SMA matches hand values", () => {
    const m = movingAverage([1, 2, 3, 4, 5], 3, "sma");
    expect(Array.from(m).slice(0, 2).every(Number.isNaN)).toBe(true);
    expect(Array.from(m).slice(2)).toEqual([2, 3, 4]);
  });
  test("EMA seeds with the SMA then recurses with alpha 2/(n+1)", () => {
    const m = movingAverage([1, 2, 3, 4], 3, "ema");
    expect(m[2]).toBe(2);
    expect(m[3]).toBeCloseTo(0.5 * 4 + 0.5 * 2, 12);
  });
});

describe("no look ahead", () => {
  test("a crossover seen on the close of bar t only trades on bar t+1", () => {
    const fast = Float64Array.from([NaN, 1, 3, 3]);
    const slow = Float64Array.from([NaN, 2, 2, 2]);
    expect(positionAt(fast, slow, 1, "long")).toBe(0);
    expect(positionAt(fast, slow, 2, "long")).toBe(0); // fast>slow first on bar 2 close
    expect(positionAt(fast, slow, 3, "long")).toBe(1);
  });
  test("changing the last close cannot change any earlier equity point", () => {
    const a = backtestPair([...close], 2, 4, "sma", "long", 0).equity!;
    const b = backtestPair([...close.slice(0, -1), 99], 2, 4, "sma", "long", 0).equity!;
    expect(Array.from(a.slice(0, -1))).toEqual(Array.from(b.slice(0, -1)));
  });
});

describe("returns and fees", () => {
  test("known tiny series gives the hand-computed return", () => {
    // fast SMA(2) vs slow SMA(3) on [1,2,3,4,5]: both defined from bar 2, fast>slow on every bar from 2.
    // Position is 1 on bars 3 and 4. Return = (4/3) * (5/4) - 1 = 5/3 - 1.
    const r = backtestPair([1, 2, 3, 4, 5], 2, 3, "sma", "long", 0);
    expect(r.totalReturn).toBeCloseTo(5 / 3 - 1, 12);
    expect(r.trades).toBe(1);
  });
  test("fee is charged on each position change", () => {
    const free = backtestPair([1, 2, 3, 4, 5], 2, 3, "sma", "long", 0);
    const paid = backtestPair([1, 2, 3, 4, 5], 2, 3, "sma", "long", 100);
    expect(paid.totalReturn).toBeLessThan(free.totalReturn);
    // one entry: bar 3 return (4/3 - 1) - 0.01, then bar 4 (5/4 - 1)
    expect(1 + paid.totalReturn).toBeCloseTo((1 + (4 / 3 - 1) - 0.01) * 1.25, 12);
  });
  test("long/short flips short when fast is below slow", () => {
    const down = [5, 4, 3, 2, 1];
    const r = backtestPair(down, 2, 3, "sma", "longshort", 0);
    expect(r.totalReturn).toBeGreaterThan(0);
    const lo = backtestPair(down, 2, 3, "sma", "long", 0);
    expect(lo.totalReturn).toBe(0);
  });
  test("buy and hold is last over first", () => {
    expect(buyAndHold(close).stats.totalReturn).toBeCloseTo(12 / 10 - 1, 12);
  });
});

describe("sweep", () => {
  const prices = Array.from({ length: 400 }, (_, i) => 100 + 10 * Math.sin(i / 9) + i * 0.05);
  test("has every fast < slow pair", () => {
    const res = sweep(prices, "sma", "long", 5);
    expect(res.cells.length).toBe(gridPairs().length);
    expect(res.cells.every((c) => c.fast < c.slow)).toBe(true);
  });
  test("a sweep cell equals the single-pair backtest", () => {
    for (const type of ["sma", "ema"] as const) {
      const res = sweep(prices, type, "longshort", 5);
      const cell = res.byKey.get(pairKey(10, 50))!;
      const single = backtestPair(prices, 10, 50, type, "longshort", 5);
      expect(cell.totalReturn).toBeCloseTo(single.totalReturn, 12);
      expect(cell.sharpe).toBeCloseTo(single.sharpe, 12);
      expect(single.equity![prices.length - 1] - 1).toBeCloseTo(cell.totalReturn, 12);
    }
  });
  test("runPair stats come from the equity it returns", () => {
    const rets = simpleReturns(prices);
    const f = movingAverage(prices, 5, "sma");
    const s = movingAverage(prices, 20, "sma");
    const r = runPair(rets, f, s, "long", 0, true);
    expect(r.equity![r.equity!.length - 1] - 1).toBeCloseTo(r.totalReturn, 12);
  });
});

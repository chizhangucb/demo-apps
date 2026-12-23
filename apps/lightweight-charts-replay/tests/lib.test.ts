import { expect, test } from "bun:test";
import { normalizeSymbol, parseYahoo } from "../src/lib/bars";
import { sma } from "../src/lib/indicators";
import { paperPnl } from "../src/lib/pnl";
import { SAMPLES } from "../src/lib/samples";

test("symbol validation", () => {
  expect(normalizeSymbol(" aapl ")).toBe("AAPL");
  expect(normalizeSymbol("BRK-B")).toBe("BRK-B");
  expect(normalizeSymbol("../etc")).toBeNull();
  expect(normalizeSymbol("")).toBeNull();
  expect(normalizeSymbol("TOOLONGSYMBOLX")).toBeNull();
});

test("parseYahoo drops null rows and builds dates", () => {
  const j = {
    chart: { result: [{ timestamp: [1700000000, 1700086400, 1700172800], meta: { gmtoffset: 0 },
      indicators: { quote: [{ open: [1, null, 3], high: [2, null, 4], low: [0.5, null, 2], close: [1.5, null, 3.5], volume: [10, null, 30] }] } }] },
  };
  const bars = parseYahoo(j);
  expect(bars.length).toBe(2);
  expect(bars[0]).toEqual({ time: "2023-11-14", open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 });
  expect(parseYahoo({})).toEqual([]);
});

test("sma has no look ahead", () => {
  const closes = [1, 2, 3, 4, 5];
  const full = sma(closes, 3);
  expect(full).toEqual([null, null, 2, 3, 4]);
  const cut = sma(closes.slice(0, 4), 3);
  expect(cut).toEqual(full.slice(0, 4));
});

test("paper pnl", () => {
  expect(paperPnl([{ side: "buy", time: "a", price: 100 }, { side: "sell", time: "b", price: 110 }], 500)).toEqual({ pnl: 10, position: 0 });
  expect(paperPnl([{ side: "buy", time: "a", price: 100 }], 120)).toEqual({ pnl: 20, position: 1 });
  expect(paperPnl([], 120)).toEqual({ pnl: 0, position: 0 });
});

test("bundled samples are real, ordered bars", () => {
  for (const [t, s] of Object.entries(SAMPLES)) {
    expect(s.ticker).toBe(t);
    expect(s.bars.length).toBeGreaterThan(300);
    for (let i = 1; i < s.bars.length; i++) expect(s.bars[i].time > s.bars[i - 1].time).toBe(true);
    for (const b of s.bars) expect(b.high >= b.low).toBe(true);
  }
});

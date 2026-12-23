import { describe, expect, test } from "bun:test";
import { MEMO_SCHEMA, ORDER, parseMemo, validTranscript } from "../src/lib/desk";
import { maxDrawdownPct, returnPct, rsi, sma, volatilityPct } from "../src/lib/indicators";
import { getScripted, getSnapshot } from "../src/lib/samples";
import { ratingFor, scriptedDebate, score } from "../src/lib/scripted";
import { normalizeSymbol, SAMPLE_TICKERS } from "../src/lib/symbols";
import { allowStart, issueTicket, verifyTicket } from "../src/lib/ticket";
import type { Snapshot } from "../src/lib/types";

describe("indicators", () => {
  test("sma over the last N closes", () => {
    expect(sma([1, 2, 3, 4, 5], 3)).toBe(4);
    expect(sma([1, 2], 3)).toBeNull();
  });
  test("returnPct", () => {
    expect(returnPct([100, 110, 121], 2)).toBeCloseTo(21, 6);
  });
  test("max drawdown", () => {
    expect(maxDrawdownPct([100, 120, 90, 130, 117])).toBeCloseTo(-25, 6);
    expect(maxDrawdownPct([1, 2, 3])).toBe(0);
  });
  test("rsi is 100 on a rising series and low on a falling one", () => {
    const up = Array.from({ length: 30 }, (_, i) => 100 + i);
    const down = up.slice().reverse();
    expect(rsi(up)).toBe(100);
    expect(rsi(down)!).toBeLessThan(1);
  });
  test("volatility of a constant growth series is zero", () => {
    const c = Array.from({ length: 40 }, (_, i) => 100 * 1.01 ** i);
    expect(volatilityPct(c, 30)!).toBeCloseTo(0, 6);
  });
});

describe("symbols", () => {
  test("validation", () => {
    expect(normalizeSymbol(" nvda ")).toBe("NVDA");
    expect(normalizeSymbol("BRK.B")).toBe("BRK.B");
    expect(normalizeSymbol("A;B")).toBeNull();
    expect(normalizeSymbol("TOOLONGSYMBOLX")).toBeNull();
    expect(normalizeSymbol(5)).toBeNull();
  });
});

describe("tickets", () => {
  test("round trip", () => {
    const t = verifyTicket(issueTicket("1.2.3.4", "NVDA"), "1.2.3.4");
    expect(t?.ticker).toBe("NVDA");
  });
  test("tampered, wrong ip and expired are rejected", () => {
    const tok = issueTicket("1.2.3.4", "NVDA", 1000);
    const [p, s] = tok.split(".");
    const forged = Buffer.from(JSON.stringify({ id: "x", ip: "1.2.3.4", ticker: "TSLA", expires: 9e15 })).toString("base64url");
    expect(verifyTicket(`${forged}.${s}`, "1.2.3.4", 1500)).toBeNull();
    expect(verifyTicket(`${p}.${s}x`, "1.2.3.4", 1500)).toBeNull();
    expect(verifyTicket(tok, "5.6.7.8", 1500)).toBeNull();
    expect(verifyTicket(tok, "1.2.3.4", 1000 + 11 * 60_000)).toBeNull();
    expect(verifyTicket(undefined, "1.2.3.4")).toBeNull();
  });
  test("one start per window", () => {
    expect(allowStart("9.9.9.9", 60_000, 0).ok).toBe(true);
    expect(allowStart("9.9.9.9", 60_000, 1000).ok).toBe(false);
    expect(allowStart("9.9.9.9", 60_000, 61_000).ok).toBe(true);
  });
});

describe("desk", () => {
  test("memo parsing", () => {
    const ok = { rating: "BUY", thesis: "t", reasons: ["a", "b", "c"], changeMyMind: "c", size: "s" };
    expect(parseMemo(ok)?.rating).toBe("BUY");
    expect(parseMemo({ ...ok, rating: "MAYBE" })).toBeNull();
    expect(parseMemo({ ...ok, reasons: [] })).toBeNull();
    expect(parseMemo(null)).toBeNull();
    expect(MEMO_SCHEMA.properties.rating.enum).toEqual(["BUY", "HOLD", "SELL"]);
  });
  test("transcript validation follows ORDER", () => {
    expect(validTranscript([])).toBe(true);
    expect(validTranscript([{ role: "market", text: "x" }])).toBe(true);
    expect(validTranscript([{ role: "quant", text: "x" }])).toBe(false);
    expect(validTranscript(ORDER.map((role) => ({ role, text: "x" })))).toBe(false);
    expect(validTranscript([{ role: "market", text: "x".repeat(2001) }])).toBe(false);
  });
});

describe("scripted desk", () => {
  const structural = new Set(["1", "3", "14", "30", "50", "52", "200", "10"]);
  for (const t of SAMPLE_TICKERS) {
    test(`${t}: ten turns, ends in a memo, every number is in the data`, () => {
      const snap = getSnapshot(t)!;
      const turns = getScripted(t)!;
      expect(turns.map((x) => x.role)).toEqual(ORDER);
      expect(turns.at(-1)!.memo!.rating).toBe(ratingFor(snap));
      expect(JSON.stringify(turns)).toBe(JSON.stringify(scriptedDebate(snap)));
      const allowed = new Set<string>(structural);
      for (const v of Object.values(snap)) if (typeof v === "number") { allowed.add(String(v)); allowed.add(String(Math.abs(v))); }
      const text = turns.map((x) => x.text + " " + (x.memo ? [x.memo.thesis, ...x.memo.reasons, x.memo.changeMyMind, x.memo.size].join(" ") : "")).join(" ");
      const stripped = text.replace(/\d{4}-\d{2}-\d{2}/g, "").replace(/\b[A-Z]{1,5}\.?\b/g, (m) => m);
      for (const n of stripped.match(/\d+(\.\d+)?/g) ?? []) {
        if (n === String(score(snap)) || n === String(Math.abs(score(snap)))) continue;
        expect(allowed.has(n) || allowed.has(String(Number(n)))).toBe(true);
      }
    });
  }
  test("ratings differ across tickers and unknown tickers have no sample", () => {
    expect(new Set(SAMPLE_TICKERS.map((t) => ratingFor(getSnapshot(t)!))).size).toBeGreaterThan(1);
    expect(getSnapshot("ZZZZ")).toBeNull();
    expect(getSnapshot("constructor")).toBeNull();
  });
  test("rule score", () => {
    const base = { close: 10, sma50: 9, sma200: 8, ret3m: 5, rsi14: 50, vol30: 20 } as Snapshot;
    expect(score(base)).toBe(3);
    expect(ratingFor({ ...base, close: 5, sma50: 9, sma200: 12, ret3m: -5 })).toBe("SELL");
  });
});

import { describe, expect, test } from "bun:test";
import precomputed from "../data/precomputed.json";
import { niceTicks, pct, ratio, weightPct } from "../src/lib/format";
import { DEFAULT_SELECTION, MAX_ASSETS, PRESETS, chosenWeights, isValidSelection, scriptedKey, selectionHint, toggleTicker } from "../src/lib/selection";
import type { Result } from "../src/lib/types";

describe("selection", () => {
  test("default is valid and made of presets", () => {
    expect(isValidSelection(DEFAULT_SELECTION)).toBe(true);
  });
  test("4 and 9 tickers are invalid, unknown tickers too", () => {
    expect(isValidSelection(PRESETS.slice(0, 4))).toBe(false);
    expect(isValidSelection(PRESETS.slice(0, 9))).toBe(false);
    expect(isValidSelection([...PRESETS.slice(0, 4), "ZZZZ"])).toBe(false);
  });
  test("toggle removes, adds and stops at the maximum", () => {
    expect(toggleTicker(DEFAULT_SELECTION, "AAPL")).not.toContain("AAPL");
    expect(toggleTicker(DEFAULT_SELECTION, "NVDA")).toContain("NVDA");
    const full = PRESETS.slice(0, MAX_ASSETS);
    expect(toggleTicker(full, PRESETS[MAX_ASSETS])).toEqual(full);
  });
  test("hint counts down to the minimum", () => {
    expect(selectionHint(PRESETS.slice(0, 3))).toContain("Pick 2 more");
    expect(selectionHint(PRESETS.slice(0, 8))).toContain("maximum");
  });
});

describe("format", () => {
  test("numbers", () => {
    expect(pct(12.345)).toBe("12.3%");
    expect(ratio(null)).toBe("n/a");
    expect(ratio(1.234)).toBe("1.23");
    expect(weightPct(0)).toBe("0%");
    expect(weightPct(0.3456)).toBe("34.6%");
  });
  test("niceTicks stay inside the range", () => {
    const t = niceTicks(1.2, 14.7);
    expect(t.length).toBeGreaterThanOrEqual(3);
    expect(t[0]).toBeGreaterThanOrEqual(1.2);
    expect(t[t.length - 1]).toBeLessThanOrEqual(14.7);
  });
});

describe("precomputed fallback", () => {
  const cases = precomputed.cases as unknown as Record<string, Result>;
  test("covers every measure and objective for the default selection", () => {
    for (const m of ["variance", "cvar", "mdd"] as const)
      for (const o of ["minrisk", "maxsharpe"] as const) {
        const r = cases[scriptedKey(m, o)];
        expect(r.source).toBe("scripted");
        expect(r.tickers).toEqual(DEFAULT_SELECTION);
        expect(chosenWeights(r).reduce((s, x) => s + x.w, 0)).toBeCloseTo(1, 6);
      }
  });
  test("chosen weights are sorted high to low and follow the objective", () => {
    const r = cases[scriptedKey("variance", "minrisk")];
    const w = chosenWeights(r);
    expect(w[0].w).toBeGreaterThanOrEqual(w[w.length - 1].w);
    expect(r.chosen).toBe("minrisk");
  });
});

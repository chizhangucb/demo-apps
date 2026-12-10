import { describe, expect, test } from "bun:test";
import {
  computeTiers,
  DEFAULT_SESSIONS,
  DEFAULT_TOKENS_PER_SESSION,
  DRAM_CAPACITY_GB,
  formatCost,
  gbPerSession,
  HBM_CAPACITY_GB,
  KV_BYTES_PER_TOKEN,
  tokensForGB,
  totalKvGB,
} from "../src/lib/tiers";
import { replay } from "../src/data/published";

describe("KV size", () => {
  test("main KV is 256 B per layer x 68 layers", () => {
    expect(KV_BYTES_PER_TOKEN).toBe(17408);
  });
  test("GB per session and back", () => {
    expect(gbPerSession(100_000)).toBeCloseTo(1.7408, 6);
    expect(tokensForGB(5.48)).toBe(314798);
  });
  test("total scales with sessions", () => {
    expect(totalKvGB(2, 100_000)).toBeCloseTo(3.4816, 6);
  });
});

describe("capacities", () => {
  test("HBM pool = 5.45M tokens x 16 ranks x 17,408 B", () => {
    expect(HBM_CAPACITY_GB).toBeCloseTo(1517.98, 1);
  });
  test("DRAM store = 1.4 TB x 2 decode nodes", () => {
    expect(DRAM_CAPACITY_GB).toBe(2800);
  });
});

describe("cost and fit", () => {
  test("cost per tier uses published $/GB", () => {
    const [hbm, dram, ssd] = computeTiers(1000);
    expect(hbm.costLow).toBe(220_000);
    expect(dram.costLow).toBe(10_000);
    expect(dram.costHigh).toBe(34_000);
    expect(ssd.costLow).toBe(1250);
  });

  const fitAt = (sessions: number) =>
    computeTiers(totalKvGB(sessions, DEFAULT_TOKENS_PER_SESSION)).map((t) => t.fits);

  // Matches Section 8.2: fits HBM at 768, exceeds HBM but fits DRAM at 1,152,
  // only SSD beyond that.
  test("768 sessions fit everywhere", () => {
    expect(DEFAULT_SESSIONS).toBe(768);
    expect(fitAt(768)).toEqual([true, true, true]);
  });
  test("1,152 sessions overflow HBM only", () => {
    expect(fitAt(1152)).toEqual([false, true, true]);
  });
  test("1,920 sessions overflow HBM and DRAM", () => {
    expect(fitAt(1920)).toEqual([false, false, true]);
  });
  test("SSD has no fixed cap", () => {
    const ssd = computeTiers(1e9)[2];
    expect(ssd.fits).toBe(true);
    expect(ssd.capacityGB).toBeNull();
  });
  test("cost format shows DRAM as a range", () => {
    expect(formatCost(10_000, 34_000)).toBe("$10.0K to $34.0K");
  });
});

describe("replay data", () => {
  test("only published session counts", () => {
    expect(replay.map((p) => p.sessions)).toEqual([768, 1152, 1536, 1920]);
  });
  test("headline: All-HBM and MFlashKV SSD both 14.2 ms P50 at 768", () => {
    const r = replay[0].rows;
    expect(r.find((x) => x.system === "hbm")?.p50).toBe(14.2);
    expect(r.find((x) => x.system === "mflashkv")?.p50).toBe(14.2);
  });
});

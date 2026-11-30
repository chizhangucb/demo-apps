import { describe, expect, test } from "bun:test";
import { PRICING } from "@/data/pricing";
import { runTool, SCRIPT, TOOLS } from "@/data/scenario";
import { scanPrompt, segments } from "@/lib/audit-scan";
import { costUsd, hitRate, metersFromUsage, ZERO } from "@/lib/cost";
import { explainApiDiagnostics, localDiff, snapshot } from "@/lib/diagnose";
import { placeholderRun } from "@/lib/placeholder";
import { buildTurn, estimateTokens, LEAKY_INSTRUCTIONS, prefixText, shuffledTools, TUNED_INSTRUCTIONS, type TurnContext } from "@/lib/prompts";

const ctx = (turnIndex: number, extra: Partial<TurnContext> = {}): TurnContext => ({
  turnIndex,
  now: `2026-11-30T10:0${turnIndex}:00.000Z`,
  requestId: `id${turnIndex}`,
  seed: 42,
  runDate: "2026-11-30",
  ...extra,
});

describe("cost math", () => {
  test("each of the four meters is priced at its own rate", () => {
    const r = PRICING.perMTok;
    expect(costUsd({ ...ZERO, uncachedInput: 1_000_000 })).toBeCloseTo(r.input);
    expect(costUsd({ ...ZERO, cacheRead: 1_000_000 })).toBeCloseTo(r.cacheRead);
    expect(costUsd({ ...ZERO, cacheWrite5m: 1_000_000 })).toBeCloseTo(r.cacheWrite5m);
    expect(costUsd({ ...ZERO, cacheWrite1h: 1_000_000 })).toBeCloseTo(r.cacheWrite1h);
    expect(costUsd({ ...ZERO, output: 1_000_000 })).toBeCloseTo(r.output);
  });

  test("Sonnet 5.5 rates match the pricing page snapshot", () => {
    expect(PRICING.perMTok).toEqual({ input: 2, cacheWrite5m: 2.5, cacheWrite1h: 4, cacheRead: 0.1, output: 10 });
  });

  test("usage maps onto meters, with TTL split when present", () => {
    const m = metersFromUsage({
      input_tokens: 10,
      output_tokens: 20,
      cache_read_input_tokens: 3000,
      cache_creation_input_tokens: 500,
      cache_creation: { ephemeral_5m_input_tokens: 400, ephemeral_1h_input_tokens: 100 },
    });
    expect(m).toEqual({ cacheRead: 3000, cacheWrite5m: 400, cacheWrite1h: 100, uncachedInput: 10, output: 20 });
    const n = metersFromUsage({ input_tokens: 1, output_tokens: 2, cache_creation_input_tokens: 7, cache_read_input_tokens: null });
    expect(n).toEqual({ cacheRead: 0, cacheWrite5m: 7, cacheWrite1h: 0, uncachedInput: 1, output: 2 });
  });

  test("hit rate is cache reads over all input", () => {
    expect(hitRate({ ...ZERO, cacheRead: 900, cacheWrite5m: 50, uncachedInput: 50 })).toBeCloseTo(0.9);
    expect(hitRate(ZERO)).toBe(0);
  });
});

describe("prompt builders", () => {
  test("tuned prefix is byte-stable across turns and requests", () => {
    const a = buildTurn("tuned", SCRIPT[0], ctx(0));
    for (let i = 1; i < SCRIPT.length; i++) {
      const b = buildTurn("tuned", SCRIPT[i], ctx(i, { seed: 1000 + i }));
      expect(prefixText(b.system, b.tools)).toBe(prefixText(a.system, a.tools));
      expect(b.effort).toBe(a.effort);
      expect(b.autoCache).toBe(true);
    }
  });

  test("tuned keeps the date out of system and tools", () => {
    const a = buildTurn("tuned", SCRIPT[0], ctx(0));
    expect(a.system).not.toContain("2026-11-30");
    expect(a.userContent.map((b) => b.text).join(" ")).toContain("2026-11-30");
  });

  test("leaky prefix changes every turn and never caches", () => {
    const seen = new Set<string>();
    for (let i = 0; i < SCRIPT.length; i++) {
      const b = buildTurn("leaky", SCRIPT[i], ctx(i));
      expect(b.autoCache).toBe(false);
      seen.add(prefixText(b.system, b.tools));
    }
    expect(seen.size).toBe(SCRIPT.length);
    const efforts = new Set(SCRIPT.map((_, i) => buildTurn("leaky", "x", ctx(i)).effort));
    expect(efforts.size).toBeGreaterThan(1);
  });

  test("shuffle never returns the canonical tool order", () => {
    for (let s = 0; s < 50; s++) expect(shuffledTools(s).map((t) => t.name)).not.toEqual(TOOLS.map((t) => t.name));
  });

  test("shared prefix is in the 3,000 to 4,000 token target (local estimate)", () => {
    const b = buildTurn("tuned", SCRIPT[0], ctx(0));
    const est = estimateTokens(prefixText(b.system, b.tools));
    expect(est).toBeGreaterThan(2800);
    expect(est).toBeLessThan(4200);
  });
});

describe("cache diagnosis", () => {
  test("local diff names the planted breakers on the leaky side", () => {
    const a = buildTurn("leaky", SCRIPT[0], ctx(0));
    const b = buildTurn("leaky", SCRIPT[1], ctx(1));
    const d = localDiff(snapshot(a.system, a.tools, a.effort, [1]), snapshot(b.system, b.tools, b.effort, [1, 2, 3]));
    expect(d.kind).toBe("miss");
    expect(d.text).toContain("tools changed (order shuffled)");
    expect(d.text).toContain("timestamp, request id");
    expect(d.text).toContain("effort changed");
  });

  test("local diff sees a clean append on the tuned side", () => {
    const a = buildTurn("tuned", SCRIPT[0], ctx(0));
    const b = buildTurn("tuned", SCRIPT[1], ctx(1));
    expect(localDiff(snapshot(a.system, a.tools, a.effort, [1]), snapshot(b.system, b.tools, b.effort, [1, 2, 3])).kind).toBe("hit");
    expect(localDiff(snapshot(a.system, a.tools, a.effort, [1, 9]), snapshot(b.system, b.tools, b.effort, [1, 2, 3])).text).toContain("earlier messages");
  });

  test("API diagnostics become plain words", () => {
    const local = { source: "local" as const, kind: "miss" as const, text: "Miss: system prompt changed (timestamp)." };
    expect(explainApiDiagnostics(null, true, local).kind).toBe("first");
    expect(explainApiDiagnostics(null, false, local).kind).toBe("hit");
    const miss = explainApiDiagnostics({ cache_miss_reason: { type: "system_changed", cache_missed_input_tokens: 3100 } }, false, local);
    expect(miss.text).toContain("system prompt changed");
    expect(miss.text).toContain("3,100");
    expect(explainApiDiagnostics(undefined, false, local).source).toBe("local");
  });
});

describe("audit scanner", () => {
  test("flags every planted anti-pattern in the leaky prompt", () => {
    const ids = new Set(scanPrompt(LEAKY_INSTRUCTIONS).map((h) => h.ruleId));
    for (const id of ["verify-ritual", "thoroughness", "emphasis", "procedure", "few-shot", "contradiction", "tool-overuse"]) expect(ids).toContain(id);
  });

  test("the tuned prompt comes back clean", () => {
    expect(scanPrompt(TUNED_INSTRUCTIONS)).toEqual([]);
  });

  test("spans never overlap and segments rebuild the text", () => {
    const hits = scanPrompt(LEAKY_INSTRUCTIONS);
    for (let i = 1; i < hits.length; i++) expect(hits[i].start).toBeGreaterThanOrEqual(hits[i - 1].end);
    expect(segments(LEAKY_INSTRUCTIONS, hits).map((s) => s.text).join("")).toBe(LEAKY_INSTRUCTIONS);
  });

  test("flags dated config", () => {
    expect(scanPrompt("Set budget_tokens to 8000.").map((h) => h.ruleId)).toContain("dated-config");
  });
});

describe("mock tools", () => {
  test("refund cannot exceed what is refundable", () => {
    expect(runTool("issue_refund", { order_id: "NW-48213", amount_usd: 203.95, reason: "lost_package" }).isError).toBe(false);
    expect(runTool("issue_refund", { order_id: "NW-48213", amount_usd: 500, reason: "lost_package" }).isError).toBe(true);
  });
  test("lookup and kb search return data", () => {
    expect(JSON.parse(runTool("lookup_order", { order_id: "nw-48213" }).content).status).toBe("lost");
    expect(runTool("search_kb", { query: "lost package refund" }).content).toContain("Lost packages");
  });
});

describe("no-key placeholder", () => {
  test("placeholder run is labeled and the tuned side is cheaper", () => {
    const r = placeholderRun("2026-11-30");
    expect(r.kind).toBe("placeholder");
    expect(r.note).toContain("not measured");
    const total = (rows: typeof r.leaky) => rows.reduce((a, t) => a + t.costUsd, 0);
    expect(total(r.tuned)).toBeLessThan(total(r.leaky));
  });
});

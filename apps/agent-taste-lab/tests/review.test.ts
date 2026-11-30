import { describe, expect, test } from "bun:test";
import { buildSystemPrompt, handleReview, MAX_INPUT_CHARS, readSkillFiles, validateRequest, type Reviewer } from "../src/lib/review";
import { MOMENTS } from "../src/lib/moments";
import { scopeRecipe } from "../src/lib/recipe";

const never: Reviewer = async () => {
  throw new Error("reviewer should not be called");
};

describe("validateRequest", () => {
  test("rejects a missing or empty body", () => {
    expect(validateRequest(null).ok).toBe(false);
    expect(validateRequest({}).ok).toBe(false);
    expect(validateRequest({ code: "   " }).ok).toBe(false);
    expect(validateRequest({ code: 42 }).ok).toBe(false);
  });
  test("caps the input length", () => {
    expect(validateRequest({ code: "a".repeat(MAX_INPUT_CHARS) }).ok).toBe(true);
    const over = validateRequest({ code: "a".repeat(MAX_INPUT_CHARS + 1) });
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.error).toContain("6,000");
  });
  test("falls back to the modal moment for unknown ids", () => {
    const v = validateRequest({ code: ".a{}", moment: "nope" });
    expect(v.ok && v.value.moment).toBe("modal");
  });
});

describe("handleReview", () => {
  test("no key returns the hand-written sample for the moment and never calls Claude", async () => {
    const { status, data } = await handleReview({ code: ".menu{}", moment: "dropdown" }, {}, never);
    expect(status).toBe(200);
    expect(data.mode).toBe("sample");
    if (data.mode === "sample") {
      expect(data.reason).toContain("Live review is off");
      expect(data.review.decision).toBe("Block");
      expect(data.review.findings.length).toBe(MOMENTS.find((m) => m.id === "dropdown")!.fixes.length);
    }
  });
  test("a blank key counts as no key", async () => {
    const { data } = await handleReview({ code: ".a{}" }, { ANTHROPIC_API_KEY: "  " }, never);
    expect(data.mode).toBe("sample");
  });
  test("bad input is a 400 even with a key", async () => {
    const { status } = await handleReview({ code: "x".repeat(MAX_INPUT_CHARS + 1) }, { ANTHROPIC_API_KEY: "k" }, never);
    expect(status).toBe(400);
  });
  test("with a key the reviewer runs and errors keep their status", async () => {
    const ok: Reviewer = async () => ({ review: { findings: [], tiers: [], decision: "Approve" }, model: "m", ms: 1 });
    expect((await handleReview({ code: ".a{}" }, { ANTHROPIC_API_KEY: "k" }, ok)).data.mode).toBe("live");
    const limited: Reviewer = async () => {
      throw Object.assign(new Error("rate limited"), { status: 429 });
    };
    expect((await handleReview({ code: ".a{}" }, { ANTHROPIC_API_KEY: "k" }, limited)).status).toBe(429);
  });
});

describe("system prompt", () => {
  test("includes both vendored skill files verbatim", () => {
    const files = readSkillFiles();
    const prompt = buildSystemPrompt(files);
    expect(files.skill).toContain("# Reviewing Animations");
    expect(files.standards).toContain("# Animation Standards Reference");
    expect(prompt).toContain(files.skill);
    expect(prompt).toContain(files.standards);
  });
});

describe("scopeRecipe", () => {
  test("hoists and renames keyframes, scales durations, forces reduced motion", () => {
    const out = scopeRecipe(".a { animation: go 300ms ease; }\n@keyframes go { to { opacity: 1; } }\n@media (prefers-reduced-motion: reduce) { .a { transform: none; } }", ".s", "x", { slow: 4, reduce: true });
    expect(out).toContain("@keyframes go-x");
    expect(out).toContain("animation: go-x 1200ms ease");
    expect(out).toContain("@media all");
    expect(out.indexOf("@keyframes")).toBeLessThan(out.indexOf(".s {"));
  });
  test("every moment recipe scopes without leftover keyframes in the nested body", () => {
    for (const m of MOMENTS) {
      for (const css of [m.defaultCss, m.skillsCss]) {
        const out = scopeRecipe(css, ".s", "y");
        const body = out.slice(out.indexOf(".s {"));
        expect(body).not.toContain("@keyframes");
      }
    }
  });
});

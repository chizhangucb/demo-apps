import { describe, expect, test } from "bun:test";
import { resolveMode, resolveProvider } from "../src/lib/mode";

describe("mode resolution", () => {
  test("no keys means SAMPLE", () => {
    expect(resolveMode({}).mode).toBe("sample");
    expect(resolveMode({ DEEPSEEK_API_KEY: "  " }).mode).toBe("sample");
    expect(resolveProvider({})).toBeNull();
  });

  test("DeepSeek wins over OpenRouter, with model override", () => {
    const m = resolveMode({ DEEPSEEK_API_KEY: "sk-a", OPENROUTER_API_KEY: "sk-b" });
    expect(m).toEqual({ mode: "deepseek", label: "LIVE (DeepSeek)", provider: "DeepSeek API", model: "deepseek-flash" });
    expect(resolveMode({ DEEPSEEK_API_KEY: "sk-a", DEEPSEEK_MODEL: "deepseek-x" }).model).toBe("deepseek-x");
    expect(resolveProvider({ DEEPSEEK_API_KEY: "sk-a" })?.url).toBe("https://api.deepseek.com/chat/completions");
  });

  test("AI Gateway fallback when deployed or signed in", () => {
    const m = resolveMode({ VERCEL: "1" });
    expect(m).toEqual({ mode: "gateway", label: "LIVE (AI Gateway)", provider: "Vercel AI Gateway", model: "deepseek/deepseek-v4.1-flash" });
    expect(resolveMode({ VERCEL_OIDC_TOKEN: "t", GATEWAY_MODEL: "x/y" }).model).toBe("x/y");
  });

  test("mode info never carries the key", () => {
    const m = resolveMode({ DEEPSEEK_API_KEY: "sk-secret" });
    expect(JSON.stringify(m)).not.toContain("sk-secret");
  });
});

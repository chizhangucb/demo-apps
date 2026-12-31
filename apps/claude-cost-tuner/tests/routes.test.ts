import { describe, expect, test } from "bun:test";
import { POST as audit } from "@/app/api/audit/route";
import { POST as effort } from "@/app/api/effort/route";
import { POST as run } from "@/app/api/run/route";
import { POST as runTurn } from "@/app/api/run-turn/route";
import { allow } from "@/lib/rate-limit";
import { liveEnabled, modelFor } from "@/server/claude";

delete process.env.VERCEL;
delete process.env.VERCEL_OIDC_TOKEN;
const post = (body: unknown) => new Request("http://x/api", { method: "POST", body: JSON.stringify(body) });

describe("no-key paths", () => {
  test("status logic reports live off and the default model", () => {
    expect(liveEnabled()).toBe(false);
    expect(liveEnabled({ VERCEL_OIDC_TOKEN: "  " })).toBe(false);
    expect(modelFor({})).toBe("claude-sonnet-5-5");
  });
  test("every live route answers 503 without a key", async () => {
    for (const r of [await run(post({})), await runTurn(post({ side: "tuned", turn: 0 })), await effort(post({ effort: "low" })), await audit(post({ prompt: "x" }))]) {
      expect(r.status).toBe(503);
    }
  });
});

describe("rate limit", () => {
  test("second hit inside the window is refused", () => {
    expect(allow("t", 60_000, 0).ok).toBe(true);
    expect(allow("t", 60_000, 30_000).ok).toBe(false);
    expect(allow("t", 60_000, 61_000).ok).toBe(true);
  });
});

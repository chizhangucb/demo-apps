import { afterEach, expect, test } from "bun:test";
import { decide, liveEnabled } from "@/server/claude";

const realFetch = globalThis.fetch;
const realToken = process.env.VERCEL_OIDC_TOKEN;
afterEach(() => {
  globalThis.fetch = realFetch;
  if (realToken === undefined) delete process.env.VERCEL_OIDC_TOKEN;
  else process.env.VERCEL_OIDC_TOKEN = realToken;
});

test("live calls go through AI Gateway with the OIDC token and no Anthropic key", async () => {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const token = `${b64({ alg: "none" })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
  process.env.VERCEL_OIDC_TOKEN = token;
  const sent: { url: string; auth: string | null; model: string }[] = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    sent.push({ url: String(url), auth: new Headers(init?.headers).get("authorization"), model: JSON.parse(String(init?.body)).model });
    return Response.json({ content: [{ type: "text", text: '{"traders":[{"id":0,"action":"hold"}]}' }], usage: { input_tokens: 1, output_tokens: 1 } });
  }) as typeof fetch;

  const env = { VERCEL: "1" };
  expect(liveEnabled(env)).toBe(true);
  expect(liveEnabled({})).toBe(false);
  await decide({ day: 1, session: 1, price: 100, recentPrices: [100], news: null, forum: [], traders: [{ id: 0, character: "balanced", cash: 1000, shares: 10 }] }, env);
  expect(sent).toEqual([{ url: "https://ai-gateway.vercel.sh/v1/messages", auth: `Bearer ${token}`, model: "anthropic/claude-sonnet-5-5" }]);
});

import { afterEach, expect, test } from "bun:test";
import { runChat } from "../src/server/provider";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = `${b64({ alg: "none" })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;

test("live chat goes through AI Gateway with the OIDC token and no key", async () => {
  process.env.VERCEL_OIDC_TOKEN = token;
  const sent: { url: string; auth: string | null; model: string }[] = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    sent.push({ url: String(url), auth: new Headers(init?.headers).get("authorization"), model: JSON.parse(String(init?.body)).model });
    return new Response('data: {"choices":[{"delta":{"content":"hi"}}]}\n\ndata: [DONE]\n\n');
  }) as typeof fetch;

  const events = [];
  for await (const ev of runChat({ VERCEL_OIDC_TOKEN: token }, { prompt: "hi", thinking: false }, new AbortController().signal)) events.push(ev);
  delete process.env.VERCEL_OIDC_TOKEN;
  expect(events).toContainEqual({ type: "delta", kind: "content", text: "hi" });
  expect(sent).toEqual([{ url: "https://ai-gateway.vercel.sh/v1/chat/completions", auth: `Bearer ${token}`, model: "deepseek/deepseek-v4.1-flash" }]);
});

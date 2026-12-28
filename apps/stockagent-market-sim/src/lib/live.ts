import { Market, scaleMix } from "./engine";
import { compareRuns, type Comparison } from "./compare";
import type { Config, Order } from "./types";
import type { Decision } from "@/server/claude";

export const LIVE_TRADERS = 6;
export const LIVE_DAYS = 4;
export const LIVE_SESSIONS = 2;
export const LIVE_EVENT_DAY = 2;

export interface LiveMeta {
  calls: number;
  seconds: number;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

export function liveConfig(base: Config): Config {
  return {
    ...base,
    mix: scaleMix(base.mix, LIVE_TRADERS),
    days: LIVE_DAYS,
    sessionsPerDay: LIVE_SESSIONS,
    eventDay: LIVE_EVENT_DAY,
    eventMode: "news",
  };
}

type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

async function runBranch(config: Config, meta: LiveMeta, f: Fetcher): Promise<ReturnType<Market["result"]>> {
  const m = new Market(config);
  for (let d = 0; d < config.days; d++) {
    m.startDay();
    const posts: Record<number, { text: string; sentiment: number }> = {};
    for (let s = 1; s <= config.sessionsPerDay; s++) {
      const ctx = m.context(s);
      const res = await f("/api/decide", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...ctx, forum: ctx.forum.map((p) => ({ trader: p.trader, character: p.character, text: p.text })) }),
      });
      const data = (await res.json()) as { decisions?: Decision[]; model?: string; usage?: { input: number; output: number }; error?: string };
      if (!res.ok || !data.decisions) throw new Error(data.error ?? `Live call failed (${res.status}).`);
      meta.calls += 1;
      meta.model = data.model ?? meta.model;
      meta.inputTokens += data.usage?.input ?? 0;
      meta.outputTokens += data.usage?.output ?? 0;
      const orders: Order[] = data.decisions.flatMap((x) => (x.action === "hold" ? [] : [{ trader: x.id, side: x.action, price: x.price, qty: x.qty }]));
      for (const x of data.decisions) if (x.post) posts[x.id] = { text: x.post, sentiment: x.sentiment };
      m.clear(s, orders);
    }
    m.endDay(posts);
  }
  return m.result("claude");
}

/** The live run: the same market with and without the event, both branches asked in parallel. Throws if any call fails. */
export async function runLive(base: Config, f: Fetcher = fetch): Promise<{ comparison: Comparison; meta: LiveMeta }> {
  const config = liveConfig(base);
  const meta: LiveMeta = { calls: 0, seconds: 0, model: "", inputTokens: 0, outputTokens: 0 };
  const t0 = Date.now();
  const [withEvent, without] = await Promise.all([runBranch(config, meta, f), runBranch({ ...config, event: "none" }, meta, f)]);
  meta.seconds = Math.round((Date.now() - t0) / 100) / 10;
  return { comparison: compareRuns(withEvent, without), meta };
}

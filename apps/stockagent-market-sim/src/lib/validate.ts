import type { DecideInput } from "@/server/claude";
import { MAX_TRADERS } from "@/server/claude";

const CHARS = new Set(["conservative", "aggressive", "balanced", "growth"]);

/** Clamp a client payload before it reaches the model: small, typed, bounded. Returns null if it is not usable. */
export function cleanDecideInput(body: unknown): DecideInput | null {
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return null;
  const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : NaN);
  const day = num(b.day);
  const session = num(b.session);
  const price = num(b.price);
  if (!(day >= 1 && day <= 10) || !(session >= 1 && session <= 4) || !(price > 1 && price < 1000)) return null;
  if (!Array.isArray(b.traders) || b.traders.length < 1 || b.traders.length > MAX_TRADERS) return null;
  const traders: DecideInput["traders"] = [];
  for (const t of b.traders as Record<string, unknown>[]) {
    const id = num(t.id);
    const cash = num(t.cash);
    const shares = num(t.shares);
    if (!Number.isInteger(id) || id < 0 || id > 99 || !CHARS.has(String(t.character)) || !(cash >= 0 && cash < 1e7) || !(shares >= 0 && shares < 1e6)) return null;
    traders.push({ id, character: String(t.character), cash: Math.round(cash * 100) / 100, shares: Math.floor(shares) });
  }
  const forum = (Array.isArray(b.forum) ? (b.forum as Record<string, unknown>[]) : []).slice(-14).map((p) => ({
    trader: Number.isInteger(num(p.trader)) ? num(p.trader) : -1,
    character: String(p.character ?? "").slice(0, 20),
    text: String(p.text ?? "").slice(0, 280),
  }));
  const recentPrices = (Array.isArray(b.recentPrices) ? (b.recentPrices as unknown[]) : []).slice(-10).map(num).filter((x) => x > 0 && x < 1000);
  const news = typeof b.news === "string" && b.news ? b.news.slice(0, 300) : null;
  return { day, session, price, recentPrices, news, forum, traders };
}

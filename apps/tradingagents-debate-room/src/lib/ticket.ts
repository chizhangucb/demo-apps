import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";

/**
 * A run is authorized by an HMAC signed ticket, because on Vercel /api/start and /api/turn
 * are separate functions that share no memory.
 */
export interface Ticket {
  id: string;
  ip: string;
  ticker: string;
  expires: number;
}

const TTL_MS = 10 * 60_000;
const lastStart = new Map<string, number>();

function key(): Buffer {
  if (process.env.VERCEL && !process.env.RUN_TICKET_SECRET) throw new Error("RUN_TICKET_SECRET is not set.");
  const base = process.env.RUN_TICKET_SECRET || "local-dev-only";
  return createHash("sha256").update(`tradingagents-debate-room:ticket:${base}`).digest();
}

function sign(payload: string): string {
  return createHmac("sha256", key()).update(payload).digest("base64url");
}

/** One start per visitor per window. Per instance, best effort. */
export function allowStart(ip: string, windowMs = 60_000, now = Date.now()): { ok: boolean; retryInS: number } {
  const prev = lastStart.get(ip);
  if (prev !== undefined && now - prev < windowMs) return { ok: false, retryInS: Math.ceil((windowMs - (now - prev)) / 1000) };
  lastStart.set(ip, now);
  if (lastStart.size > 5000) for (const [k, t] of lastStart) if (now - t > 10 * windowMs) lastStart.delete(k);
  return { ok: true, retryInS: 0 };
}

export function issueTicket(ip: string, ticker: string, now = Date.now()): string {
  const t: Ticket = { id: randomUUID(), ip, ticker, expires: now + TTL_MS };
  const payload = Buffer.from(JSON.stringify(t)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifyTicket(token: unknown, ip: string, now = Date.now()): Ticket | null {
  if (typeof token !== "string") return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const want = Buffer.from(sign(payload));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  let t: Ticket;
  try {
    t = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (t.ip !== ip || typeof t.expires !== "number" || t.expires < now) return null;
  return t;
}

export function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
}

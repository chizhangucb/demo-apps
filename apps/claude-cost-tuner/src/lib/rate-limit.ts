import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";

/** In-memory limits for live mode. Per instance, best effort, which is fine for a demo. */
const lastHit = new Map<string, number>();

export function allow(key: string, windowMs: number, now = Date.now()): { ok: boolean; retryInS: number } {
  const prev = lastHit.get(key);
  if (prev !== undefined && now - prev < windowMs) return { ok: false, retryInS: Math.ceil((windowMs - (now - prev)) / 1000) };
  lastHit.set(key, now);
  if (lastHit.size > 5000) for (const [k, t] of lastHit) if (now - t > 10 * windowMs) lastHit.delete(k);
  return { ok: true, retryInS: 0 };
}

/**
 * Run tickets: one live run (5 turns per side) per visitor per minute.
 * On Vercel, /api/run and /api/run-turn are separate functions that do not share memory,
 * so the ticket is a signed token (HMAC) any instance can verify, not a map entry.
 * The per-side turn count is still tracked in memory as a best-effort replay guard.
 */
interface Ticket {
  id: string;
  ip: string;
  expires: number;
  /** Fixed per run so the tuned side has one date and the leaky shuffle has one seed. */
  seed: number;
  runDate: string;
}

function ticketKey(): Buffer {
  if (process.env.VERCEL && !process.env.RUN_TICKET_SECRET) throw new Error("RUN_TICKET_SECRET is not set.");
  const base = process.env.RUN_TICKET_SECRET || "local-dev-only";
  return createHash("sha256").update(`claude-cost-tuner:ticket:${base}`).digest();
}

function sign(payload: string): string {
  return createHmac("sha256", ticketKey()).update(payload).digest("base64url");
}

export function issueTicket(ip: string, now = Date.now()): { ok: true; id: string; ticket: Ticket } | { ok: false; retryInS: number } {
  const gate = allow(`run:${ip}`, 60_000, now);
  if (!gate.ok) return { ok: false, retryInS: gate.retryInS };
  const ticket: Ticket = {
    id: randomUUID(),
    ip,
    expires: now + 10 * 60_000,
    seed: Math.floor(Math.random() * 1e9),
    runDate: new Date(now).toISOString().slice(0, 10),
  };
  const payload = Buffer.from(JSON.stringify(ticket)).toString("base64url");
  return { ok: true, id: `${payload}.${sign(payload)}`, ticket };
}

const used = new Map<string, { leaky: number; tuned: number; expires: number }>();

export function consumeTicket(token: string, side: "leaky" | "tuned", maxTurns: number, now = Date.now()): Ticket | null {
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
  if (typeof t.expires !== "number" || t.expires < now) return null;
  for (const [k, u] of used) if (u.expires < now) used.delete(k);
  const u = used.get(t.id) ?? { leaky: 0, tuned: 0, expires: t.expires };
  if (u[side] >= maxTurns) return null;
  u[side] += 1;
  used.set(t.id, u);
  return t;
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

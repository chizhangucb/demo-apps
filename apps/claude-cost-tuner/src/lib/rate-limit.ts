/** In-memory limits for live mode. Single instance only, which is fine for a demo. */
const lastHit = new Map<string, number>();

export function allow(key: string, windowMs: number, now = Date.now()): { ok: boolean; retryInS: number } {
  const prev = lastHit.get(key);
  if (prev !== undefined && now - prev < windowMs) return { ok: false, retryInS: Math.ceil((windowMs - (now - prev)) / 1000) };
  lastHit.set(key, now);
  if (lastHit.size > 5000) for (const [k, t] of lastHit) if (now - t > 10 * windowMs) lastHit.delete(k);
  return { ok: true, retryInS: 0 };
}

/** Run tickets: one live run (5 turns per side) per visitor per minute. */
interface Ticket {
  ip: string;
  expires: number;
  used: { leaky: number; tuned: number };
  /** Fixed per run so the tuned side has one date and the leaky shuffle has one seed. */
  seed: number;
  runDate: string;
}
const tickets = new Map<string, Ticket>();

export function issueTicket(ip: string, now = Date.now()): { ok: true; id: string; ticket: Ticket } | { ok: false; retryInS: number } {
  const gate = allow(`run:${ip}`, 60_000, now);
  if (!gate.ok) return { ok: false, retryInS: gate.retryInS };
  for (const [k, t] of tickets) if (t.expires < now) tickets.delete(k);
  const id = crypto.randomUUID();
  const ticket: Ticket = {
    ip,
    expires: now + 10 * 60_000,
    used: { leaky: 0, tuned: 0 },
    seed: Math.floor(Math.random() * 1e9),
    runDate: new Date(now).toISOString().slice(0, 10),
  };
  tickets.set(id, ticket);
  return { ok: true, id, ticket };
}

export function consumeTicket(id: string, side: "leaky" | "tuned", maxTurns: number, now = Date.now()): Ticket | null {
  const t = tickets.get(id);
  if (!t || t.expires < now || t.used[side] >= maxTurns) return null;
  t.used[side] += 1;
  return t;
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

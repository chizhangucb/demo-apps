import { describe, expect, test } from "bun:test";
import { consumeTicket, issueTicket } from "../src/lib/rate-limit";

describe("run tickets", () => {
  test("a signed ticket verifies without shared memory and allows 5 turns per side", () => {
    const t = issueTicket("10.0.0.1");
    if (!t.ok) throw new Error("expected a ticket");
    expect(t.id).toContain(".");
    for (let i = 0; i < 5; i++) expect(consumeTicket(t.id, "tuned", 5)?.seed).toBe(t.ticket.seed);
    expect(consumeTicket(t.id, "tuned", 5)).toBeNull();
    expect(consumeTicket(t.id, "leaky", 5)?.runDate).toBe(t.ticket.runDate);
  });

  test("tampered, malformed and expired tickets are rejected", () => {
    const t = issueTicket("10.0.0.2");
    if (!t.ok) throw new Error("expected a ticket");
    const [payload, sig] = t.id.split(".");
    const forged = Buffer.from(JSON.stringify({ ...t.ticket, seed: 1 })).toString("base64url");
    expect(consumeTicket(`${forged}.${sig}`, "leaky", 5)).toBeNull();
    expect(consumeTicket(payload, "leaky", 5)).toBeNull();
    expect(consumeTicket("", "leaky", 5)).toBeNull();
    expect(consumeTicket(t.id, "leaky", 5, Date.now() + 11 * 60_000)).toBeNull();
  });

  test("one run per visitor per minute", () => {
    const now = Date.now();
    expect(issueTicket("10.0.0.3", now).ok).toBe(true);
    expect(issueTicket("10.0.0.3", now + 1000).ok).toBe(false);
  });
});

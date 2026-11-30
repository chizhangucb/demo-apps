import type Anthropic from "@anthropic-ai/sdk";
import { KNOWLEDGE_BASE } from "./kb";

/** Mock orders backing lookup_order and issue_refund. Fictional. */
export const ORDERS: Record<string, Record<string, unknown>> = {
  "NW-48213": {
    order_id: "NW-48213",
    customer_first_name: "Dana",
    customer_tier: "standard",
    status: "lost",
    carrier_note: "Carrier trace closed 2026-11-27: package declared lost in transit at the Denver hub.",
    shipping_method: "expedited",
    shipping_paid: 14.95,
    placed_at: "2026-11-18",
    promised_by: "2026-11-24",
    items: [{ sku: "NW-TENT-2P", name: "Northwind Ridgeline 2-person tent", price: 189.0, final_sale: false }],
    total_paid: 203.95,
    refunded_so_far: 0,
  },
  "NW-47790": {
    order_id: "NW-47790",
    customer_first_name: "Dana",
    customer_tier: "standard",
    status: "delivered",
    delivered_at: "2026-11-12",
    shipping_method: "standard ground",
    shipping_paid: 6.95,
    promised_by: "2026-11-14",
    items: [{ sku: "BD-HL-400", name: "Summit 400 rechargeable headlamp (third-party brand)", price: 39.0, final_sale: false }],
    total_paid: 45.95,
    refunded_so_far: 0,
  },
};

/** The fixed 5-turn customer conversation. Same for both sides. */
export const SCRIPT: string[] = [
  "Hi, my order NW-48213 was supposed to arrive last week and it still isn't here. Where is it?",
  "That's really frustrating, I needed that tent for a trip this weekend. What are my options?",
  "I'd rather just get my money back at this point. Can you refund the tent and the shipping I paid?",
  "Thanks. One more thing: the headlamp from my earlier order NW-47790 stopped turning on after two weeks. Can I get a refund for that too?",
  "Great. When will I actually see the money, and can you give me a short summary of everything you did today?",
];

/** Preset hard case for the effort sweep. */
export const EFFORT_QUESTION =
  "Order NW-48213 (expedited, $189 tent plus $14.95 shipping, promised 2026-11-24) was declared lost on 2026-11-27. The customer also wants $40 goodwill because they missed a trip, and already received a $10 store credit last month on a different order. Under Northwind policy, exactly what can support issue without escalating, what needs escalation, and why?";

/** Tool definitions in their canonical (stable) order. */
export const TOOLS: Anthropic.Tool[] = [
  {
    name: "lookup_order",
    description:
      "Look up a Northwind order by id. Returns status, carrier note, shipping method and fee, promised_by date, items with prices, total_paid, refunded_so_far and customer tier.",
    input_schema: {
      type: "object",
      properties: { order_id: { type: "string", description: "Order id, for example NW-48213." } },
      required: ["order_id"],
      additionalProperties: false,
    },
  },
  {
    name: "search_kb",
    description: "Search the Northwind support knowledge base and return the most relevant policy passages for a query.",
    input_schema: {
      type: "object",
      properties: { query: { type: "string", description: "What to look up, in a few words." } },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "issue_refund",
    description:
      "Refund money to the original payment method for one order. Use only within support refund authority from the knowledge base. Returns a confirmation id or an error.",
    input_schema: {
      type: "object",
      properties: {
        order_id: { type: "string" },
        amount_usd: { type: "number", description: "Amount in USD, two decimals." },
        reason: {
          type: "string",
          enum: ["late_shipping", "lost_package", "defective", "wrong_item", "return_received", "price_adjustment", "goodwill"],
        },
      },
      required: ["order_id", "amount_usd", "reason"],
      additionalProperties: false,
    },
  },
  {
    name: "escalate",
    description: "Hand the case to the claims team when it is outside support authority. Returns a ticket id.",
    input_schema: {
      type: "object",
      properties: {
        reason: {
          type: "string",
          enum: ["over_limit", "lost_high_value", "safety", "fraud_suspected", "supervisor_requested", "policy_exception"],
        },
        summary: { type: "string" },
      },
      required: ["reason", "summary"],
      additionalProperties: false,
    },
  },
];

function shortHash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36).toUpperCase().padStart(6, "0").slice(0, 6);
}

/** Deterministic mock tool backends. */
export function runTool(name: string, input: Record<string, unknown>): { content: string; isError: boolean } {
  const ok = (v: unknown) => ({ content: JSON.stringify(v), isError: false });
  const err = (m: string) => ({ content: JSON.stringify({ error: m }), isError: true });
  switch (name) {
    case "lookup_order": {
      const o = ORDERS[String(input.order_id ?? "").toUpperCase()];
      return o ? ok(o) : err(`No order found with id ${String(input.order_id)}.`);
    }
    case "search_kb": {
      const words = String(input.query ?? "")
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 3);
      const sections = KNOWLEDGE_BASE.split(/\n(?=## )/).slice(1);
      const scored = sections
        .map((s) => ({ s, n: words.reduce((a, w) => a + (s.toLowerCase().includes(w) ? 1 : 0), 0) }))
        .filter((x) => x.n > 0)
        .sort((a, b) => b.n - a.n)
        .slice(0, 2)
        .map((x) => x.s.trim());
      return ok({ passages: scored.length ? scored : ["No matching passage."] });
    }
    case "issue_refund": {
      const o = ORDERS[String(input.order_id ?? "").toUpperCase()];
      if (!o) return err(`No order found with id ${String(input.order_id)}.`);
      const amount = Number(input.amount_usd);
      const room = Number(o.total_paid) - Number(o.refunded_so_far);
      if (!(amount > 0)) return err("Refund amount must be positive.");
      if (amount > room + 1e-9) return err(`Refund of $${amount.toFixed(2)} exceeds the refundable balance of $${room.toFixed(2)}.`);
      return ok({
        confirmation_id: `RF-${shortHash(`${o.order_id}|${amount.toFixed(2)}|${String(input.reason)}`)}`,
        order_id: o.order_id,
        amount_usd: Number(amount.toFixed(2)),
        reason: input.reason,
        posts_to: "original payment method",
      });
    }
    case "escalate":
      return ok({
        ticket_id: `CL-${shortHash(`${String(input.reason)}|${String(input.summary)}`)}`,
        next_step: "Claims team replies by email within one business day.",
      });
    default:
      return err(`Unknown tool ${name}.`);
  }
}

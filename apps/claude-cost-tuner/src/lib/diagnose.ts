import type Anthropic from "@anthropic-ai/sdk";

export interface Diagnosis {
  /** Where the explanation came from. */
  source: "api" | "local";
  /** hit | miss | first | pending | unknown */
  kind: "hit" | "miss" | "first" | "pending" | "unknown";
  /** Plain words for the UI. */
  text: string;
}

export interface PrefixSnapshot {
  system: string;
  toolNames: string[];
  toolsJson: string;
  effort: string;
  /** JSON of the messages that the next request must replay unchanged. */
  messagesJson: string;
}

/** Name the volatile bits we planted, so a miss reads "system prompt changed (timestamp, request id)". */
function systemChangeDetail(prev: string, next: string): string {
  const bits: string[] = [];
  const ts = /Current server time: ([^.\n]+)\./;
  const rid = /Request ID: ([^.\n]+)\./;
  if (prev.match(ts)?.[1] !== next.match(ts)?.[1]) bits.push("timestamp");
  if (prev.match(rid)?.[1] !== next.match(rid)?.[1]) bits.push("request id");
  return bits.length ? ` (${bits.join(", ")})` : "";
}

/**
 * Local prefix diff. Render order is tools, then system, then messages; the first
 * difference is where the cache stops, and every planted breaker found is named.
 */
export function localDiff(prev: PrefixSnapshot | null, next: PrefixSnapshot): Diagnosis {
  if (!prev) return { source: "local", kind: "first", text: "First request: nothing to compare yet." };
  const reasons: string[] = [];
  if (prev.toolsJson !== next.toolsJson) {
    const reordered = prev.toolNames.join(",") !== next.toolNames.join(",");
    reasons.push(`tools changed${reordered ? " (order shuffled)" : ""}`);
  }
  if (prev.system !== next.system) reasons.push(`system prompt changed${systemChangeDetail(prev.system, next.system)}`);
  if (prev.effort !== next.effort) reasons.push(`effort changed (${prev.effort} to ${next.effort})`);
  if (!next.messagesJson.startsWith(prev.messagesJson.slice(0, -1))) reasons.push("earlier messages edited, not only appended");
  if (reasons.length === 0) return { source: "local", kind: "hit", text: "No divergence: prefix replayed byte for byte." };
  const [first, ...rest] = reasons;
  return { source: "local", kind: "miss", text: `Miss: ${first}${rest.length ? `; also ${rest.join("; ")}` : ""}.` };
}

export function snapshot(system: string, tools: Anthropic.Tool[], effort: string, messages: unknown[]): PrefixSnapshot {
  return {
    system,
    toolNames: tools.map((t) => t.name),
    toolsJson: JSON.stringify(tools),
    effort,
    messagesJson: JSON.stringify(messages),
  };
}

const REASON_WORDS: Record<string, string> = {
  model_changed: "model changed",
  system_changed: "system prompt changed",
  tools_changed: "tools changed",
  messages_changed: "earlier messages changed",
};

/** Turn the API `diagnostics` object into plain words, enriched with what we know we planted. */
export function explainApiDiagnostics(
  diag: { cache_miss_reason: { type: string; cache_missed_input_tokens?: number } | null } | null | undefined,
  isFirst: boolean,
  local: Diagnosis,
): Diagnosis {
  if (isFirst) return { source: "api", kind: "first", text: "First request: diagnostics opted in, nothing to compare yet." };
  if (diag === undefined) return { ...local, text: `${local.text} (API returned no diagnostics; local prefix diff shown.)` };
  if (diag === null) return { source: "api", kind: "hit", text: "No divergence: prefix replayed byte for byte." };
  const r = diag.cache_miss_reason;
  if (r === null) return { source: "api", kind: "pending", text: "Diagnosis still pending when the reply was sent." };
  if (r.type === "previous_message_not_found") return { source: "api", kind: "unknown", text: "API had no record of the previous request." };
  if (r.type === "unavailable") {
    const hint = local.kind === "miss" ? ` Local diff: ${local.text.replace(/^Miss: /, "")}` : "";
    return { source: "api", kind: "unknown", text: `API could not diagnose (for example thinking or effort changed).${hint}` };
  }
  const words = REASON_WORDS[r.type] ?? r.type;
  const missed = r.cache_missed_input_tokens ? `, about ${r.cache_missed_input_tokens.toLocaleString("en-US")} tokens not reused` : "";
  const detail = local.kind === "miss" ? ` Planted breakers found: ${local.text.replace(/^Miss: /, "").replace(/\.$/, "")}.` : "";
  return { source: "api", kind: "miss", text: `Miss: ${words}${missed}.${detail}` };
}

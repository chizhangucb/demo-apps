/**
 * Quick pattern match for the article's anti-pattern list, using the signal
 * regexes from the vendored prompt-audit.md. Not a substitute for the full audit.
 */
export interface ScanRule {
  id: string;
  group: string;
  label: string;
  why: string;
  re: RegExp;
}

export interface ScanHit {
  ruleId: string;
  group: string;
  label: string;
  why: string;
  start: number;
  end: number;
  text: string;
}

export const SCAN_RULES: ScanRule[] = [
  {
    id: "verify-ritual",
    group: "1b Scaffolds",
    label: "Verification ritual",
    why: "\"Verify twice\" style rituals add tokens and latency; current models check their work when it matters.",
    re: /\b(verify|check|re-?read)\b[^.\n]{0,40}\b(twice|two times|again|three times)\b|\b(double|triple)[- ]check\b/gi,
  },
  {
    id: "thoroughness",
    group: "1a Pressure language",
    label: "Thoroughness booster",
    why: "\"Be maximally thorough\" over-applies on current models and inflates output and thinking spend.",
    re: /\b(be (maximally|extremely|very|as) thorough|more thorough|do not be lazy|don'?t be lazy|do not stop early|don'?t stop early)\b/gi,
  },
  {
    id: "emphasis",
    group: "1a Pressure language",
    label: "Emphasis booster",
    why: "Capitalized CRITICAL / MUST / NEVER / ALWAYS stop carrying information and make behavior rigid.",
    re: /\b(CRITICAL|IMPORTANT|YOU MUST|MUST|NEVER|ALWAYS)\b(?=[\s:!])/g,
  },
  {
    id: "procedure",
    group: "1c Over-specification",
    label: "Mandatory procedure",
    why: "Step-by-step choreography for judgment tasks is usually worse than the model's own plan.",
    re: /\b(MANDATORY PROCEDURE|STEP \d+:|follow (all|these) (\w+ )?steps)/gi,
  },
  {
    id: "scaffold",
    group: "1b Scaffolds",
    label: "Thinking scaffold",
    why: "Scratchpad and \"think step by step\" prose is replaced by adaptive thinking plus effort.",
    re: /(think step by step|take a deep breath|<scratchpad>|<thinking>|write a plan under)/gi,
  },
  {
    id: "few-shot",
    group: "1c Over-specification",
    label: "Stale few-shot example",
    why: "A single gold example freezes an older model's tone and length into the new one.",
    re: /\bExample\b[^:\n]{0,40}(follow this format exactly|:)/gi,
  },
  {
    id: "tool-overuse",
    group: "1c Over-specification",
    label: "Forced tool calls",
    why: "\"Call X for every ...\" forces redundant tool calls and extra round trips.",
    re: /\bcall \w+ for every\b[^.\n]*/gi,
  },
  {
    id: "dated-config",
    group: "4 Request config",
    label: "Dated configuration",
    why: "Manual thinking budgets (budget_tokens) are rejected on current models; use effort.",
    re: /\b(budget_tokens|thinking budget|temperature\s*[:=])/gi,
  },
];

const REFUND_YES = /\b(always|you may|go ahead and)\b[^.\n]{0,40}\brefund\b/i;
const REFUND_NO = /\bnever\b[^.\n]{0,40}\brefund\b[^.\n]{0,60}\b(escalat|supervisor|approval)/i;

export const MAX_AUDIT_CHARS = 8000;

export function scanPrompt(text: string): ScanHit[] {
  const input = text.slice(0, MAX_AUDIT_CHARS);
  const hits: ScanHit[] = [];
  for (const rule of SCAN_RULES) {
    for (const m of input.matchAll(rule.re)) {
      if (m.index === undefined || m[0].length === 0) continue;
      hits.push({ ruleId: rule.id, group: rule.group, label: rule.label, why: rule.why, start: m.index, end: m.index + m[0].length, text: m[0] });
    }
  }
  const yes = REFUND_YES.exec(input);
  const no = REFUND_NO.exec(input);
  if (yes && no) {
    const why = "Two refund rules contradict each other; the model spends effort reconciling them and behaves unpredictably.";
    for (const m of [yes, no]) hits.push({ ruleId: "contradiction", group: "1e Prohibition clusters", label: "Contradictory rules", why, start: m.index, end: m.index + m[0].length, text: m[0] });
  }
  // Keep the earliest, longest span when two rules overlap, so highlights never nest.
  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  const out: ScanHit[] = [];
  for (const h of hits) {
    const last = out[out.length - 1];
    if (last && h.start < last.end) continue;
    out.push(h);
  }
  return out;
}

export interface Segment {
  text: string;
  hit?: ScanHit;
}

export function segments(text: string, hits: ScanHit[]): Segment[] {
  const out: Segment[] = [];
  let pos = 0;
  for (const h of hits) {
    if (h.start > pos) out.push({ text: text.slice(pos, h.start) });
    out.push({ text: text.slice(h.start, h.end), hit: h });
    pos = h.end;
  }
  if (pos < text.length) out.push({ text: text.slice(pos) });
  return out;
}

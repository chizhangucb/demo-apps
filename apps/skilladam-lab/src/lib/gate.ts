export type Verdict = { accepted: true } | { accepted: false; reason: "size" | "score"; message: string };

/** Keep an edit only if it fits the budget and does not lower the total score. */
export function gate(changed: number, budget: number, totalBefore: number, totalAfter: number): Verdict {
  if (changed > budget) return { accepted: false, reason: "size", message: `Rejected: ${changed} changed lines is over the budget of ${budget}.` };
  if (totalAfter < totalBefore - 1e-9) return { accepted: false, reason: "score", message: `Rejected: total score fell from ${totalBefore.toFixed(2)} to ${totalAfter.toFixed(2)}.` };
  return { accepted: true };
}

import type { MemoryEntry, Outcome } from "./types";
import type { Verdict } from "./gate";

/** Classify a tried fix from the verdict and the per-task score changes. */
export function classify(verdict: Verdict, deltas: number[]): { outcome: Outcome; why: string } {
  if (!verdict.accepted) return { outcome: "reverted", why: verdict.message };
  const hurt = deltas.filter((d) => d < -0.05).length;
  if (hurt > 0) return { outcome: "mixed", why: `Kept, but ${hurt} task${hurt === 1 ? "" : "s"} got worse.` };
  const helped = deltas.filter((d) => d > 0.05).length;
  return { outcome: "kept", why: `Kept: ${helped} task${helped === 1 ? "" : "s"} improved, none got worse.` };
}

export function remember(memory: MemoryEntry[], entry: MemoryEntry): MemoryEntry[] {
  return [...memory, entry];
}

/** Fixes that were reverted: the proposer is told not to repeat them. */
export function avoid(memory: MemoryEntry[]): MemoryEntry[] {
  return memory.filter((m) => m.outcome === "reverted");
}

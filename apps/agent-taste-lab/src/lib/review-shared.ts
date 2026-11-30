import type { Tier } from "./moments";

export const MAX_INPUT_CHARS = 6000;

export type Finding = { before: string; after: string; why: string };
export type Review = { findings: Finding[]; tiers: Tier[]; decision: "Block" | "Approve" };

export type ReviewResponse =
  | { mode: "live"; review: Review; model: string; ms: number }
  | { mode: "sample"; review: Review; reason: string }
  | { mode: "error"; error: string };

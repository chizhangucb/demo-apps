import type { Meters } from "./cost";
import type { Diagnosis } from "./diagnose";
import type { Effort, Side } from "./prompts";

export interface TurnRow {
  turn: number;
  side: Side;
  user: string;
  reply: string;
  meters: Meters;
  costUsd: number;
  latencyMs: number;
  apiCalls: number;
  toolCalls: string[];
  effort: Effort;
  diagnosis: Diagnosis;
}

export interface RunRecord {
  /** "recorded" = a real live run saved as a fixture; "placeholder" = modeled, not measured. */
  kind: "recorded" | "placeholder";
  date: string;
  model: string;
  note: string;
  leaky: TurnRow[];
  tuned: TurnRow[];
}

export interface EffortRow {
  effort: Effort;
  output: number | null;
  costUsd: number | null;
  latencyMs: number | null;
  answer: string;
}

export interface EffortRecord {
  kind: "recorded" | "placeholder";
  date: string;
  model: string;
  question: string;
  note: string;
  rows: EffortRow[];
}

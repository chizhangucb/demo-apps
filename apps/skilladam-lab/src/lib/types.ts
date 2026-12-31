/** A skill is a list of lines, so edits and diffs are exact. */
export type Lines = string[];

export interface Task {
  id: string;
  title: string;
  /** Short code diff the skill is tested on. */
  code: string;
  /** What a good answer must find (used by the live judge and shown in the replay). */
  bug: string;
}

/** An edit: remove `remove` lines at index `at`, then insert `insert` there. */
export interface EditOp {
  at: number;
  remove: number;
  insert: string[];
}

export type Outcome = "kept" | "mixed" | "reverted";

export interface MemoryEntry {
  id: string;
  round: number;
  problem: string;
  fix: string;
  outcome: Outcome;
  why: string;
}

export interface DiffLine {
  kind: "add" | "del" | "same";
  text: string;
  /** line number in the old file (del, same) */
  oldNo?: number;
  /** line number in the new file (add, same) */
  newNo?: number;
}

/** One authored round of the SkillAdam-style loop. */
export interface SaStep {
  problem: string;
  fix: string;
  ops: EditOp[];
  /** Scores per task after applying the proposal (authored, SCRIPTED). */
  scores: number[];
}

/** One authored round of the rewrite-everything loop. */
export interface RwStep {
  skill: Lines;
  scores: number[];
}

export interface Scenario {
  id: string;
  name: string;
  goal: string;
  tasks: Task[];
  base: Lines;
  baseScores: number[];
  sa: SaStep[];
  rw: RwStep[];
}

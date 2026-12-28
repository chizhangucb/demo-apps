import { runScripted } from "./engine";
import { CHARACTER_LABEL, CHARACTERS, type Character, type Config, type RunResult } from "./types";
import { EVENT_LABEL } from "./characters";

export interface WealthRow {
  character: Character;
  count: number;
  /** Mean final wealth per trader. */
  withEvent: number;
  without: number;
  diffPct: number;
}

export interface Comparison {
  withEvent: RunResult;
  without: RunResult;
  /** First day whose close differs between the runs, or null. */
  divergeDay: number | null;
  maxGapPct: number;
  maxGapDay: number | null;
  rows: WealthRow[];
  summary: string;
}

const pct = (a: number, b: number) => (b === 0 ? 0 : ((a - b) / b) * 100);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function compareRuns(withEvent: RunResult, without: RunResult): Comparison {
  let divergeDay: number | null = null;
  let maxGapPct = 0;
  let maxGapDay: number | null = null;
  const n = Math.min(withEvent.days.length, without.days.length);
  for (let i = 0; i < n; i++) {
    const a = withEvent.days[i].close;
    const b = without.days[i].close;
    if (divergeDay === null && a !== b) divergeDay = withEvent.days[i].day;
    const gap = pct(a, b);
    if (Math.abs(gap) > Math.abs(maxGapPct)) {
      maxGapPct = gap;
      maxGapDay = withEvent.days[i].day;
    }
  }
  const rows: WealthRow[] = CHARACTERS.flatMap((c) => {
    const ids = withEvent.traders.filter((t) => t.character === c).map((t) => t.id);
    if (!ids.length) return [];
    const a = mean(ids.map((i) => withEvent.wealth[i]));
    const b = mean(ids.map((i) => without.wealth[i]));
    return [{ character: c, count: ids.length, withEvent: a, without: b, diffPct: pct(a, b) }];
  });
  const ev = withEvent.config.event;
  let summary: string;
  if (ev === "none" && divergeDay !== null) {
    summary = "No event in either run, so any gap is model variation between the two independent runs.";
  } else if (ev === "none" || divergeDay === null) {
    summary = "No event, so the two runs are the same market: the lines sit on top of each other.";
  } else {
    const best = [...rows].sort((x, y) => y.diffPct - x.diffPct)[0];
    const worst = [...rows].sort((x, y) => x.diffPct - y.diffPct)[0];
    summary =
      `${EVENT_LABEL[ev]} on day ${withEvent.config.eventDay}: the price first differs on day ${divergeDay} and the biggest gap is ${maxGapPct.toFixed(1)}% on day ${maxGapDay}. ` +
      `Final price ${withEvent.finalPrice.toFixed(2)} with the event vs ${without.finalPrice.toFixed(2)} without. ` +
      (rows.length > 1
        ? `${CHARACTER_LABEL[best.character]} traders did best against the no-event run (${best.diffPct >= 0 ? "+" : ""}${best.diffPct.toFixed(1)}%), ${CHARACTER_LABEL[worst.character]} worst (${worst.diffPct >= 0 ? "+" : ""}${worst.diffPct.toFixed(1)}%).`
        : "");
  }
  return { withEvent, without, divergeDay, maxGapPct, maxGapDay, rows, summary };
}

/** The same market twice from one seed: once with the event, once without. */
export function runComparison(config: Config): Comparison {
  return compareRuns(runScripted(config), runScripted({ ...config, event: "none" }));
}

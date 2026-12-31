// Records one real live run and one effort sweep into src/data/fixtures. Needs VERCEL_OIDC_TOKEN (`vercel env pull`).
// Run with: bun run record   (numbers are written exactly as the API returned them)
import { writeFileSync } from "node:fs";
import { EFFORT_QUESTION, SCRIPT } from "../src/data/scenario";
import { EFFORTS, type Side } from "../src/lib/prompts";
import type { EffortRecord, EffortRow, RunRecord, TurnRow } from "../src/lib/types";
import { liveEnabled, modelFor, runEffort, runTurn, type TurnInput } from "../src/server/claude";

if (!liveEnabled()) {
  console.error("VERCEL_OIDC_TOKEN is not set; nothing recorded.");
  process.exit(1);
}
const date = new Date().toISOString().slice(0, 10);
const seed = Math.floor(Math.random() * 1e9);

async function side(s: Side): Promise<TurnRow[]> {
  const rows: TurnRow[] = [];
  let state: Pick<TurnInput, "messages" | "previousMessageId" | "previousPrefix"> = { messages: [], previousMessageId: null, previousPrefix: null };
  for (let turn = 0; turn < SCRIPT.length; turn++) {
    const out = await runTurn({ side: s, turn, seed, runDate: date, ...state });
    rows.push(out.row);
    state = { messages: out.messages, previousMessageId: out.lastMessageId, previousPrefix: out.lastPrefix };
    console.log(`${s} turn ${turn + 1}: $${out.row.costUsd.toFixed(4)} ${out.row.diagnosis.text}`);
  }
  return rows;
}

const [leaky, tuned] = await Promise.all([side("leaky"), side("tuned")]);
const run: RunRecord = { kind: "recorded", date, model: modelFor(), note: "Recorded from a real live run; numbers are the API's usage fields.", leaky, tuned };
writeFileSync("src/data/fixtures/run.json", JSON.stringify(run, null, 2) + "\n");

const rows: EffortRow[] = [];
for (const e of EFFORTS) {
  const row = await runEffort(e, EFFORT_QUESTION);
  rows.push(row);
  console.log(`effort ${e}: ${row.output} output tokens`);
}
const sweep: EffortRecord = { kind: "recorded", date, model: modelFor(), question: EFFORT_QUESTION, note: "Recorded from a real live sweep.", rows };
writeFileSync("src/data/fixtures/effort.json", JSON.stringify(sweep, null, 2) + "\n");
console.log("Recorded fixtures.");

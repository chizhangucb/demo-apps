// Writes data/scripted/<TICKER>.json: the canned debate for each sample snapshot (rule based, no model).
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { scriptedDebate } from "../src/lib/scripted";
import { SAMPLE_TICKERS } from "../src/lib/symbols";
import type { Snapshot } from "../src/lib/types";

const root = join(import.meta.dir, "..", "data");
for (const t of SAMPLE_TICKERS) {
  const snap = JSON.parse(readFileSync(join(root, "sample", `${t}.json`), "utf8")) as Snapshot;
  const turns = scriptedDebate(snap);
  writeFileSync(join(root, "scripted", `${t}.json`), JSON.stringify(turns, null, 2) + "\n");
  console.log(t, turns[turns.length - 1].memo?.rating);
}

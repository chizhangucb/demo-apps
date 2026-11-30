// Writes clearly labeled placeholder fixtures. Real fixtures come from scripts/record.ts.
import { writeFileSync } from "node:fs";
import { placeholderEffort, placeholderRun } from "../src/lib/placeholder";

const date = process.argv[2] ?? new Date().toISOString().slice(0, 10);
writeFileSync("src/data/fixtures/run.json", JSON.stringify(placeholderRun(date), null, 2) + "\n");
writeFileSync("src/data/fixtures/effort.json", JSON.stringify(placeholderEffort(date), null, 2) + "\n");
console.log(`Wrote placeholder fixtures dated ${date}.`);

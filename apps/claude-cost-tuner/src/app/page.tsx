import { CostTuner } from "@/components/cost-tuner";
import { SourcesView } from "@/components/sources-view";
import effortFixture from "@/data/fixtures/effort.json";
import runFixture from "@/data/fixtures/run.json";
import { LEAKY_INSTRUCTIONS } from "@/lib/prompts";
import { placeholderRun } from "@/lib/placeholder";
import type { EffortRecord, RunRecord } from "@/lib/types";

const run = runFixture as RunRecord;
const effort = effortFixture as EffortRecord;

// Pre-run estimate: the modeled run for both sides (local token estimate, nominal output).
const modeled = placeholderRun("estimate");
const estimateUsd = [...modeled.leaky, ...modeled.tuned].reduce((a, r) => a + r.costUsd, 0);

const auditPrompt = `You are Northwind Help, the customer support assistant for Northwind Outfitters.\n\n${LEAKY_INSTRUCTIONS}`;

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">Claude Cost Tuner</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          The same support-bot conversation, run two ways. The leaky setup keeps missing the prompt cache and over-works; the tuned one replays a byte-stable prefix and
          stays lean. Each turn shows cache reads, cache writes, uncached input, output, cost at {run.model} rates, and why the cache hit or missed.
        </p>
      </header>
      <CostTuner run={run} effort={effort} auditPrompt={auditPrompt} estimateUsd={estimateUsd} sources={<SourcesView />} />
      <footer className="border-t pt-3 text-xs text-muted-foreground">
        Northwind Outfitters is fictional. The leaky prompt&apos;s anti-patterns are planted from Anthropic&apos;s list, not a customer prompt.
      </footer>
    </main>
  );
}

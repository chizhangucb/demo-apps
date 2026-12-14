import { Cite, Section } from "./common";
import { CONSOLIDATION, TASK_SPOTLIGHT, src } from "@/lib/data";

function Dots({ n, of, color }: { n: number; of: number; color: string }) {
  return (
    <div className="flex gap-1" aria-label={`${n} of ${of}`}>
      {Array.from({ length: of }, (_, i) => <span key={i} className={`size-3 rounded-full ${i < n ? color : "bg-muted"}`} />)}
    </div>
  );
}

export function Tasks() {
  return (
    <Section id="tasks" kicker="Task spotlight" title="Before vs after consolidation, layout by layout">
      <div className="grid gap-4 md:grid-cols-3">
        {TASK_SPOTLIGHT.map((t) => (
          <div key={t.name} className="space-y-3 rounded-xl border p-4">
            <div className="flex items-baseline justify-between">
              <p className="font-medium">{t.name}</p>
              <p className={`font-mono ${t.after >= t.before ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>{t.before}/{t.of} to {t.after}/{t.of}</p>
            </div>
            <div className="space-y-1 text-xs text-muted-foreground">
              <div className="flex items-center justify-between gap-2"><span>Pre-training</span><Dots n={t.before} of={t.of} color="bg-sky-500" /></div>
              <div className="flex items-center justify-between gap-2"><span>Robota-Harness</span><Dots n={t.after} of={t.of} color="bg-emerald-500" /></div>
            </div>
            <p className="text-sm text-muted-foreground">{t.what}</p>
          </div>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        Make Kong and Tic Tac Toe together give 17 of the 37 extra successes. Across all 340 episodes, {CONSOLIDATION.gained} failures became successes and {CONSOLIDATION.lost} successes became failures. Both columns use a harness; this is pre-training vs consolidation, not with vs without a harness. <Cite source={src.s42} />
      </p>
    </Section>
  );
}

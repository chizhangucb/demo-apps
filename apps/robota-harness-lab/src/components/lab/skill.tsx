"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Bar, Cite, COLORS, Section } from "./common";
import { LIBRARY, OUTPUT_PER_DECISION, src } from "@/lib/data";

// Our own walk-through of the carry contract described in the paper (Sec. 2.3, Fig. 5)
// and on the project site. Illustrative: not a recorded call, no real measurements.
const STEPS = [
  { name: "Locate", family: "Perception and geometry", detail: "Find the object and the target; estimate centre, extent and top height from masks and depth." },
  { name: "Choose arm by dry run", family: "Planning", detail: "Check each arm's reach at the object and at the target before any motion. If no arm reaches, refuse now and say why." },
  { name: "Pick", family: "Manipulation", detail: "Grasp with the chosen arm; check the grip is held." },
  { name: "Place", family: "Manipulation", detail: "Transport and set the object on the target." },
  { name: "Check placement", family: "Verification", detail: "Measure where the object ended up against the target." },
  { name: "One bounded retry", family: "Local recovery", detail: "On a near miss, re-pick and re-place once. If that fails, report the failed stage and reason." },
  { name: "Return one compact result", family: "Tool result", detail: "Status, a few measurements, and the failed stage if any. The model reads this and makes its next decision." },
];

export function Skill() {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setI((x) => (x + 1) % STEPS.length), 1300);
    return () => clearInterval(t);
  }, [playing]);
  return (
    <Section id="skill" kicker="One native skill call" title="What carry(object, target) does inside one call">
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <code className="rounded bg-muted px-2 py-1 text-sm">carry(&quot;red block&quot;, &quot;blue plate&quot;)</code>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setPlaying((p) => !p)}>{playing ? "Pause" : "Play"}</Button>
              <Button size="sm" variant="outline" onClick={() => { setPlaying(false); setI((x) => (x + 1) % STEPS.length); }}>Step</Button>
            </div>
          </div>
          <ol className="relative space-y-2">
            {STEPS.map((s, k) => {
              const state = k < i ? "done" : k === i ? "now" : "todo";
              return (
                <li key={s.name} data-state={state} className={`flex gap-3 rounded-lg border p-3 transition-all duration-300 ${state === "now" ? "border-emerald-500 bg-emerald-500/10" : state === "done" ? "opacity-80" : "opacity-45"}`}>
                  <span className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-mono ${state === "todo" ? "bg-muted" : "bg-emerald-500 text-white"}`}>{state === "done" ? "✓" : k + 1}</span>
                  <div>
                    <div className="flex flex-wrap items-baseline gap-2"><span className="font-medium">{s.name}</span><span className="text-xs text-muted-foreground">{s.family}</span></div>
                    <p className={`text-sm text-muted-foreground ${state === "now" ? "" : "hidden sm:block"}`}>{s.detail}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="text-xs text-muted-foreground">Illustrative walk-through in our own words, following the paper&apos;s description of carry. Not a recorded call. <Cite source={src.s2} /></p>
        </div>
        <div className="space-y-4">
          <div className="space-y-3 rounded-xl border p-4">
            <p className="font-medium">Generated text per decision</p>
            <Bar label="Pre-training: writes a program" value={OUTPUT_PER_DECISION.before} max={OUTPUT_PER_DECISION.before} color={COLORS.pre} right={`~${OUTPUT_PER_DECISION.before.toLocaleString("en-US")} tokens`} />
            <Bar label="Robota-Harness: calls a native tool" value={OUTPUT_PER_DECISION.after} max={OUTPUT_PER_DECISION.before} color={COLORS.harness} right={`~${OUTPUT_PER_DECISION.after} tokens`} />
            <p className="text-xs text-muted-foreground">About 2,840 vs 325 output tokens per decision, Opus 5.5 on 101 matched layouts. <Cite source={src.s42} /></p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border p-3"><div className="font-mono text-2xl">{LIBRARY.nativeTools}</div><div className="text-xs text-muted-foreground">native tools</div></div>
            <div className="rounded-lg border p-3"><div className="font-mono text-2xl">{LIBRARY.families}</div><div className="text-xs text-muted-foreground">tool families</div></div>
            <div className="rounded-lg border p-3"><div className="font-mono text-2xl">{LIBRARY.patterns}</div><div className="text-xs text-muted-foreground">composition patterns</div></div>
          </div>
          <p className="text-xs text-muted-foreground">Counts from the project&apos;s tools page. <Cite source={src.tools} /></p>
        </div>
      </div>
    </Section>
  );
}

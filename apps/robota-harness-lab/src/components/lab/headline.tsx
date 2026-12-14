"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Cite, COLORS } from "./common";
import { MODELS, ROBODOJO, src } from "@/lib/data";

const opus = MODELS[0].results;
const cells = Array.from({ length: ROBODOJO.episodes }, (_, i) => i);

// Our own illustration: one cell per RoboDojo episode. Successes are drawn first,
// in no particular task order. It is not a map of which episodes succeeded.
function Grid({ filled, color }: { filled: number; color: string }) {
  return (
    <div className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-[3px]" aria-hidden>
      {cells.map((i) => (
        <div key={i} className={`aspect-square rounded-[2px] transition-colors duration-300 ${i < filled ? color : "bg-muted"}`} style={{ transitionDelay: `${i * 2}ms` }} />
      ))}
    </div>
  );
}

export function Headline() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOn(true), 600);
    return () => clearTimeout(t);
  }, []);
  const none = opus.none!;
  const h = opus.harness!;
  return (
    <section id="headline" className="space-y-6 pt-10 pb-6">
      <div className="space-y-3">
        <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Robota-RSI, explained from published results</p>
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">
          Same robot model, same weights. A coding agent rewrote its harness, and success went from{" "}
          <span className="text-zinc-500">9.1%</span> to <span className="text-emerald-600 dark:text-emerald-400">49.4%</span>.
        </h1>
        <p className="max-w-3xl text-muted-foreground">
          A harness is everything around the model: the strategy it is told to follow and the library of tools it can call. Robota-RSI keeps
          the model frozen and lets a coding agent edit the harness from execution feedback. Opus 5.5 on RoboDojo, {ROBODOJO.configurations}{" "}
          configurations x {ROBODOJO.episodesPerConfig} episodes = {ROBODOJO.episodes} episodes per setting.
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2 rounded-xl border p-4">
          <div className="flex items-baseline justify-between">
            <span className="font-medium">Without harness</span>
            <span className="font-mono text-2xl tabular-nums">{none.count}<span className="text-sm text-muted-foreground"> / 340</span></span>
          </div>
          <Grid filled={on ? none.count! : 0} color={COLORS.none} />
          <p className="text-xs text-muted-foreground">{none.success}% success, task score {none.score}</p>
        </div>
        <div className="space-y-2 rounded-xl border p-4">
          <div className="flex items-baseline justify-between">
            <span className="font-medium">With Robota-Harness</span>
            <span className="font-mono text-2xl tabular-nums">{h.count}<span className="text-sm text-muted-foreground"> / 340</span></span>
          </div>
          <Grid filled={on ? h.count! : 0} color={COLORS.harness} />
          <p className="text-xs text-muted-foreground">{h.success}% success, task score {h.score}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <span className="rounded-full border px-3 py-1 font-medium text-foreground">Model weights unchanged</span>
        <span>One cell per episode, successes grouped first. Our own illustration of the counts, not a map of which episodes passed.</span>
        <Cite source={src.t2} />
        <Button variant="ghost" size="sm" onClick={() => { setOn(false); setTimeout(() => setOn(true), 350); }}>Replay</Button>
      </div>
    </section>
  );
}

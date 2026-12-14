"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Bar, Cite, COLORS, Section, TEXT } from "./common";
import {
  CONSOLIDATION, INIT_LABEL, MODELS, ROBOWILD_DEV, ROBOWILD_FINAL, ROBOWILD_STEPS, src, type InitId,
} from "@/lib/data";

const opus = MODELS[0].results;

type StageId = "pre" | "cons" | "post";
const STAGES: { id: StageId; n: number; name: string; plain: string; loop: string[] }[] = [
  {
    id: "pre",
    n: 1,
    name: "Pre-training",
    plain:
      "Start from the bare model. One shared strategy and one shared tool library serve all 27 source tasks. A coding agent (Opus 5.5 at maximum reasoning effort) compares execution traces with stronger task-specific reference runs, finds lessons that should apply everywhere, and edits instructions and code. Here the controller still writes a small program at every decision.",
    loop: ["Propose an edit to strategy or tools", "Run targeted tests on the changed code", "Evaluate across the source tasks", "Keep if it helps, revert if not"],
  },
  {
    id: "cons",
    n: 2,
    name: "Consolidation",
    plain:
      "The programs the controller kept writing share recurring sequences. The coding agent packages those into checked native skills, such as carry(object, target), with checks and bounded recovery built in. Microbenchmarks find the stage where a skill fails; end-to-end rollouts decide what to keep. A revision stays only if execution cost drops with success held or improved. The result is Robota-Harness.",
    loop: ["Package a recurring sequence as a skill", "Microbenchmark the skill from varied starts", "Roll out end to end on source tasks", "Keep if cheaper with success held"],
  },
  {
    id: "post",
    n: 3,
    name: "Post-training",
    plain:
      "Copy the shared harness for one target task and keep improving only the strategy for that task, with the inherited tool library fixed. On 10 RoboWild tasks (Mobile ALOHA), each task gets 30 strategy updates. The same loop also adapted copies in a real-to-sim rebuild of a dual-arm YAM cell, which then ran on the real robot.",
    loop: ["Propose a task-specific strategy edit", "Run 4 episodes on the target task", "Track the best development progress", "Keep the best strategy for final tests"],
  },
];

function Loop({ steps }: { steps: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % steps.length), 1100);
    return () => clearInterval(t);
  }, [steps]);
  return (
    <ol className="grid gap-2 sm:grid-cols-4" aria-label="improvement loop">
      {steps.map((s, k) => (
        <li key={s} className={`relative rounded-lg border p-3 text-sm transition-all duration-300 ${k === i ? "border-emerald-500 bg-emerald-500/10 shadow-sm" : "opacity-70"}`}>
          <span className="mb-1 block font-mono text-xs text-muted-foreground">{k + 1}{k === steps.length - 1 ? " then repeat" : ""}</span>
          {s}
        </li>
      ))}
    </ol>
  );
}

const LINE: Record<InitId, string> = { scratch: "stroke-zinc-400", pre: "stroke-sky-500", harness: "stroke-emerald-500" };
const DOT: Record<InitId, string> = { scratch: "fill-zinc-400", pre: "fill-sky-500", harness: "fill-emerald-500" };

function DevChart() {
  const W = 420, H = 200, P = 32;
  const x = (s: number) => P + (s / 30) * (W - P - 12);
  const y = (v: number) => H - P - (v / 0.8) * (H - P - 10);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Best development progress over 30 RSI steps">
      {[0, 0.2, 0.4, 0.6, 0.8].map((v) => (
        <g key={v}>
          <line x1={P} x2={W - 12} y1={y(v)} y2={y(v)} className="stroke-border" />
          <text x={P - 6} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground text-[10px]">{v.toFixed(1)}</text>
        </g>
      ))}
      {ROBOWILD_STEPS.map((s) => (
        <text key={s} x={x(s)} y={H - P + 16} textAnchor="middle" className="fill-muted-foreground text-[10px]">{s}</text>
      ))}
      <text x={(W + P) / 2} y={H - 2} textAnchor="middle" className="fill-muted-foreground text-[10px]">RSI steps</text>
      {(Object.keys(ROBOWILD_DEV) as InitId[]).map((k) => (
        <g key={k}>
          <polyline fill="none" strokeWidth={2.5} className={LINE[k]} points={ROBOWILD_DEV[k].map((v, i) => `${x(ROBOWILD_STEPS[i])},${y(v)}`).join(" ")} />
          {ROBOWILD_DEV[k].map((v, i) => <circle key={i} cx={x(ROBOWILD_STEPS[i])} cy={y(v)} r={3} className={DOT[k]} />)}
          <text x={x(30) - 4} y={y(ROBOWILD_DEV[k][5]) + (k === "scratch" ? 15 : -7)} textAnchor="end" className="fill-foreground text-[10px] font-medium">{ROBOWILD_DEV[k][5].toFixed(3)}</text>
        </g>
      ))}
    </svg>
  );
}

function StageNumbers({ id }: { id: StageId }) {
  if (id === "pre")
    return (
      <div className="space-y-3">
        <Bar label="Without harness" value={opus.none!.success} max={100} color={COLORS.none} right={`${opus.none!.success}% (31/340)`} />
        <Bar label="After Harness Pre-training" value={opus.pre!.success} max={100} color={COLORS.pre} right={`${opus.pre!.success}% (131/340)`} />
        <p className="text-sm text-muted-foreground">Task score 0.117 to 0.485. <Cite source={src.t2} /></p>
      </div>
    );
  if (id === "cons")
    return (
      <div className="space-y-3">
        <Bar label="Harness Pre-training" value={opus.pre!.success} max={100} color={COLORS.pre} right={`${opus.pre!.success}% (131/340)`} />
        <Bar label="Robota-Harness (consolidated)" value={opus.harness!.success} max={100} color={COLORS.harness} right={`${opus.harness!.success}% (168/340)`} />
        <div className="grid grid-cols-2 gap-3 pt-1 text-sm">
          <div className="rounded-lg border p-3"><div className="font-mono text-xl text-emerald-600 dark:text-emerald-400">+{CONSOLIDATION.gained}</div>failed episodes now solved</div>
          <div className="rounded-lg border p-3"><div className="font-mono text-xl text-rose-600 dark:text-rose-400">-{CONSOLIDATION.lost}</div>former successes now fail</div>
        </div>
        <p className="text-sm text-muted-foreground">
          Net +{CONSOLIDATION.extraSuccesses}. {CONSOLIDATION.categoriesImproved} of {CONSOLIDATION.categories} task categories improve: Long-Horizon {CONSOLIDATION.longHorizon.before}% to {CONSOLIDATION.longHorizon.after}%, while Generalization (random) slips {CONSOLIDATION.generalizationRandom.before}% to {CONSOLIDATION.generalizationRandom.after}%. And it runs cheaper (see the cost view). <Cite source={src.s42} />
        </p>
      </div>
    );
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-medium">Final evaluation after 30 updates (selected strategy, 4 runs per task)</p>
        {(Object.keys(ROBOWILD_FINAL) as InitId[]).map((k) => (
          <Bar key={k} label={INIT_LABEL[k]} value={ROBOWILD_FINAL[k].progress} max={1} color={COLORS[k === "scratch" ? "none" : k]} right={`${ROBOWILD_FINAL[k].progress.toFixed(3)} progress, ${ROBOWILD_FINAL[k].successes}/${ROBOWILD_FINAL[k].of} solved`} />
        ))}
        <Cite source={src.t3} />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium">Best development progress so far, mean of 10 tasks</p>
        <DevChart />
        <div className="flex flex-wrap gap-3 text-xs">
          {(Object.keys(INIT_LABEL) as InitId[]).map((k) => <span key={k} className={TEXT[k === "scratch" ? "none" : k]}>&#9679; {INIT_LABEL[k]}</span>)}
        </div>
        <p className="text-xs text-muted-foreground">
          Two different measures. The 0.488 vs 0.293 headline is the final test of the chosen strategy (Table 3). The curve is the best score seen during development (Fig. 9), which is why it ends higher, at 0.682 vs 0.412. <Cite source={src.fig9} />
        </p>
      </div>
    </div>
  );
}

export function Stages() {
  const [stage, setStage] = useState<StageId>("pre");
  const s = STAGES.find((x) => x.id === stage)!;
  return (
    <Section id="stages" kicker="How it learns" title="Three stages, one loop">
      <div className="flex flex-wrap gap-2" role="tablist">
        {STAGES.map((x) => (
          <Button key={x.id} role="tab" aria-selected={stage === x.id} data-stage={x.id} variant={stage === x.id ? "default" : "outline"} onClick={() => setStage(x.id)}>
            {x.n}. {x.name}
          </Button>
        ))}
      </div>
      <div className="grid gap-6 rounded-xl border p-5 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-4">
          <p className="leading-relaxed">{s.plain}</p>
          <Loop steps={s.loop} />
          <p className="text-xs text-muted-foreground">The loop runs on harness files only. Model weights are never trained.</p>
        </div>
        <StageNumbers id={stage} />
      </div>
    </Section>
  );
}

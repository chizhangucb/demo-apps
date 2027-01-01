"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { softmax } from "@/core/loss";
import { DEFAULTS, init, PROMPT, samplerLogits, type Settings, startProbs, step, update, VOCAB, type State } from "@/core/toy";
import { DriftChart, OFF, ON, PathMap, WordBars } from "./charts";

const MAX_STEPS = 600;
const ANSWERS = [16, 64, 256, null] as const;

function Range({ label, value, shown, min, max, stepSize, onChange, hint }: { label: string; value: number; shown: string; min: number; max: number; stepSize: number; onChange: (v: number) => void; hint: string }) {
  return (
    <label className="block text-sm">
      <span className="flex justify-between font-medium">
        {label}
        <span className="font-mono tabular-nums">{shown}</span>
      </span>
      <input type="range" className="w-full accent-slate-900" min={min} max={max} step={stepSize} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="text-muted-foreground text-xs">{hint}</span>
    </label>
  );
}

function readout(s: Settings, pull: number): string {
  if (s.distance === 0) return "The two copies are identical, so there is no drift to cancel.";
  if (s.reward === 0) return "A reward of 0 gives no update at all. Try any other number.";
  const noise = s.answers === null ? "" : " The small jiggle left is sampling noise, which averages to zero.";
  if (s.fix && pull < 1e-6) return `Fix on: the average pull is zero, so the model holds where it is.${noise}`;
  if (s.fix) return `Fix on, using only the top ${s.k} words: the tail is a guess, so a little pull is left.`;
  const way = s.reward > 0 ? "toward" : "away from";
  return `Fix off: every answer scores the same, yet the model is pulled ${way} the sampler. The sampler then copies the new model, stays just as far off, and it happens again.`;
}

export function Lab() {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [state, setState] = useState<State>(() => init());
  const [playing, setPlaying] = useState(false);
  const count = state.history[state.history.length - 1].step;
  const running = playing && count < MAX_STEPS;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setState((s) => (s.history[s.history.length - 1].step < MAX_STEPS ? step(s, settings) : s)), 60);
    return () => clearInterval(timer);
  }, [running, settings]);

  const set = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }));
  const restart = (seed: number) => {
    setPlaying(false);
    setState(init(seed));
  };
  const trainer = softmax(state.theta);
  const sampler = softmax(samplerLogits(state.theta, state.offset, settings.distance));
  // The exact average update right now, without sampling noise.
  const pull = Math.hypot(...update(state.theta, state.offset, { ...settings, answers: null }, state.draw));
  const gap = sampler.reduce((s, q, i) => s + Math.abs(q - trainer[i]), 0) / 2;

  return (
    <section id="lab" className="grid scroll-mt-4 gap-4 lg:grid-cols-[19rem_1fr]">
      <div className="space-y-4 rounded-xl border p-4">
        <Range label="How far apart the copies are" value={settings.distance} shown={settings.distance.toFixed(2)} min={0} max={1} stepSize={0.05} onChange={(distance) => set({ distance })} hint={`Right now ${(gap * 100).toFixed(1)}% of the sampler's probability sits on different words.`} />
        <Range label="Reward for every answer" value={settings.reward} shown={`${settings.reward > 0 ? "+" : ""}${settings.reward.toFixed(2)}`} min={-1} max={1} stepSize={0.25} onChange={(reward) => set({ reward })} hint="The same for all, so there is nothing to learn." />
        <fieldset className="text-sm">
          <legend className="font-medium">Answers per step</legend>
          <div className="mt-1 flex gap-1">
            {ANSWERS.map((n) => (
              <Button key={String(n)} size="sm" variant={settings.answers === n ? "default" : "outline"} aria-pressed={settings.answers === n} onClick={() => set({ answers: n })}>
                {n ?? "all words"}
              </Button>
            ))}
          </div>
          <p className="text-muted-foreground mt-1 text-xs">&quot;all words&quot; takes the exact average, with no sampling noise.</p>
        </fieldset>
        <Range label="Words the sampler logs (top-k)" value={settings.k} shown={settings.k === VOCAB ? `all ${VOCAB}` : String(settings.k)} min={2} max={VOCAB} stepSize={1} onChange={(k) => set({ k })} hint="Used by the fix only. The real method logs 128 out of a huge vocabulary." />
        <button type="button" role="switch" aria-checked={settings.fix} onClick={() => set({ fix: !settings.fix })} className="w-full rounded-lg border-2 p-3 text-left font-semibold text-white" style={{ background: settings.fix ? ON : OFF, borderColor: settings.fix ? ON : OFF }}>
          Score centering: {settings.fix ? "ON" : "OFF"}
          <span className="block text-xs font-normal">Click to turn the fix {settings.fix ? "off" : "on"}</span>
        </button>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setPlaying(!running)} disabled={count >= MAX_STEPS}>
            {running ? "Pause" : "Train"}
          </Button>
          <Button variant="outline" onClick={() => setState(step(state, settings))} disabled={running || count >= MAX_STEPS}>
            One step
          </Button>
          <Button variant="outline" onClick={() => restart(state.seed)}>
            Reset
          </Button>
          <Button variant="outline" onClick={() => restart(state.seed + 1)}>
            New direction
          </Button>
        </div>
        {count >= MAX_STEPS && <p className="text-muted-foreground text-xs">Stopped at {MAX_STEPS} steps. Press Reset to start over.</p>}
      </div>

      <div className="min-w-0 space-y-4">
        <div className="rounded-xl border p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold">How far the model has moved</h2>
            <p className="font-mono text-sm tabular-nums">
              step {count} · moved {(state.history[count].moved * 100).toFixed(1)}%
            </p>
          </div>
          <p className="text-sm" aria-live="polite">
            {readout(settings, pull)}
          </p>
          <div className="mt-2 grid items-center gap-3 sm:grid-cols-[1fr_14rem]">
            <DriftChart history={state.history} />
            <PathMap history={state.history} />
          </div>
          <p className="text-muted-foreground mt-1 text-xs">
            <span style={{ color: OFF }}>■</span> fix off <span className="ml-2" style={{ color: ON }}>■</span> fix on. The map starts at the ring; left to right is the direction the sampler is off.
          </p>
        </div>
        <div className="rounded-xl border p-4">
          <h2 className="mb-2 font-semibold">Next word after &quot;{PROMPT} …&quot;</h2>
          <WordBars trainer={trainer} start={startProbs} sampler={sampler} />
        </div>
      </div>
    </section>
  );
}

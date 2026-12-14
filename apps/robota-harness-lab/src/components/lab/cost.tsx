"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Cite, COLORS, Section } from "./common";
import { COST, ratio, reduction, SETTING_LABEL, type Baseline, type CostMetric } from "@/lib/data";

const SECONDS_PER_MINUTE = 0.6; // animation scale: 1 published minute plays in 0.6 s

function fmt(m: CostMetric, v: number) {
  if (m.unit === "USD") return `$${v.toFixed(m.digits)}`;
  if (m.unit === "tokens") return v.toLocaleString("en-US");
  if (m.unit === "min") return `${v.toFixed(m.digits)} min`;
  return v.toFixed(m.digits);
}

function change(m: CostMetric) {
  if (m.after > m.before) return { text: `${ratio(m.after, m.before)}x more`, good: false };
  if (m.key === "time") return { text: `${ratio(m.before, m.after)}x faster`, good: true };
  return { text: `${reduction(m.before, m.after)}% less`, good: true };
}

function EpisodeClock({ before, after, beforeLabel }: { before: number; after: number; beforeLabel: string }) {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const raf = useRef<number>(0);
  useEffect(() => {
    if (!playing) return;
    const start = performance.now() - t * SECONDS_PER_MINUTE * 1000;
    const tick = (now: number) => {
      const mins = (now - start) / 1000 / SECONDS_PER_MINUTE;
      if (mins >= before) { setT(before); setPlaying(false); return; }
      setT(mins);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, before]);
  const rows = [
    { label: beforeLabel, total: before, color: COLORS.none },
    { label: "Robota-Harness", total: after, color: COLORS.harness },
  ];
  return (
    <div className="space-y-3 rounded-xl border p-4" id="clock">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">Episode clock</p>
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm tabular-nums" data-testid="clock-time">{t.toFixed(2)} min</span>
          <Button size="sm" onClick={() => { if (t >= before) setT(0); setPlaying((p) => !p); }} data-testid="clock-play">
            {playing ? "Pause" : t >= before ? "Replay" : "Play"}
          </Button>
        </div>
      </div>
      {rows.map((r) => {
        const done = t >= r.total;
        return (
          <div key={r.label} className="space-y-1">
            <div className="flex justify-between text-sm">
              <span>{r.label}</span>
              <span className={`font-mono tabular-nums ${done ? "font-semibold" : "text-muted-foreground"}`}>{done ? `done at ${r.total.toFixed(2)} min` : `${Math.min(t, r.total).toFixed(2)} / ${r.total.toFixed(2)} min`}</span>
            </div>
            <div className="h-4 w-full overflow-hidden rounded bg-muted">
              <div className={`h-full ${r.color}`} style={{ width: `${(Math.min(t, r.total) / before) * 100}%` }} />
            </div>
          </div>
        );
      })}
      <p className="text-xs text-muted-foreground">Illustrated from per-episode means, not a recorded run. Bars advance at the published mean duration, scaled so 1 minute plays in {SECONDS_PER_MINUTE} s.</p>
    </div>
  );
}

export function Cost() {
  const [b, setB] = useState<Baseline>("none");
  const v = COST[b];
  const time = v.metrics.find((m) => m.key === "time")!;
  return (
    <Section id="cost" kicker="Opus 5.5, per episode" title="Faster and cheaper, against which baseline?">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Baseline:</span>
        {(["none", "pre"] as Baseline[]).map((k) => (
          <Button key={k} variant={b === k ? "default" : "outline"} size="sm" onClick={() => setB(k)} data-baseline={k}>
            {SETTING_LABEL[k]}
          </Button>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-3 rounded-xl border p-4">
          <div>
            <p className="font-medium">{v.title}</p>
            <p className="text-sm text-muted-foreground">{v.caption} <Cite source={v.source} /></p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr><th className="py-1 pr-2 font-normal">Metric</th><th className="py-1 pr-2 font-normal">{SETTING_LABEL[b]}</th><th className="py-1 pr-2 font-normal">Robota-Harness</th><th className="py-1 font-normal">Change</th></tr>
              </thead>
              <tbody>
                {v.metrics.map((m) => {
                  const c = change(m);
                  return (
                    <tr key={m.key} className="border-t">
                      <td className="py-2 pr-2">{m.label}</td>
                      <td className="py-2 pr-2 font-mono tabular-nums">{fmt(m, m.before)}</td>
                      <td className="py-2 pr-2 font-mono tabular-nums">{fmt(m, m.after)}</td>
                      <td className={`py-2 font-medium ${c.good ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>{c.text}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {b === "pre" ? (
            <p className="text-xs text-muted-foreground">More decisions and more input tokens, but far less generated text: the controller now calls native tools instead of writing programs. The abstract&apos;s 1.49x and 45.5% are this comparison.</p>
          ) : (
            <p className="text-xs text-muted-foreground">The project site&apos;s 2.44x and 62.2% headline is this comparison. Token and decision counts are only published for the other baseline.</p>
          )}
        </div>
        <EpisodeClock key={b} before={time.before} after={time.after} beforeLabel={SETTING_LABEL[b]} />
      </div>
    </Section>
  );
}

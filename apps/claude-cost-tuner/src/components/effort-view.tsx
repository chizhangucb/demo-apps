"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { fmtUsd } from "@/lib/cost";
import { EFFORTS } from "@/lib/prompts";
import type { EffortRecord, EffortRow } from "@/lib/types";

export function EffortView({ recorded, live }: { recorded: EffortRecord; live: boolean }) {
  const [rows, setRows] = useState<EffortRow[] | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focus, setFocus] = useState(0);
  const view = rows ?? recorded.rows;
  const isLive = rows !== null;

  async function sweep() {
    setError(null);
    setRunning(true);
    const out: EffortRow[] = recorded.rows.map((r) => ({ ...r, output: null, costUsd: null, latencyMs: null, answer: "(Waiting...)" }));
    setRows([...out]);
    try {
      for (let i = 0; i < EFFORTS.length; i++) {
        setFocus(i);
        const res = await fetch("/api/effort", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ effort: EFFORTS[i] }) });
        const j = await res.json();
        if (!res.ok) throw new Error(`${EFFORTS[i]}: ${j.error ?? res.status}`);
        out[i] = j;
        setRows([...out]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  }

  const maxOut = Math.max(1, ...view.map((r) => r.output ?? 0));
  const label = isLive ? (running ? "Live sweep in progress" : "Live sweep") : recorded.kind === "recorded" ? `Recorded sweep, ${recorded.date}` : `Placeholder sweep, ${recorded.date}`;

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-lg border bg-card p-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={isLive ? "default" : recorded.kind === "recorded" ? "secondary" : "outline"}>{label}</Badge>
              <span className="text-xs text-muted-foreground">{recorded.model}, tuned system prompt, output_config.effort</span>
            </div>
            <p className="max-w-3xl text-sm">
              <span className="font-medium">Question: </span>
              {recorded.question}
            </p>
            {!isLive && recorded.kind === "placeholder" && <p className="max-w-3xl text-xs text-amber-800">{recorded.note}</p>}
          </div>
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <Button onClick={sweep} disabled={!live || running}>
              {running ? "Sweeping..." : "Run sweep live"}
            </Button>
            <span className="text-[11px] text-muted-foreground">{live ? "Five calls, low to max. One sweep per minute." : "Live mode needs ANTHROPIC_API_KEY on the server."}</span>
          </div>
        </div>
        <div className="max-w-md space-y-1.5">
          <div className="flex justify-between text-xs text-muted-foreground">
            {EFFORTS.map((e, i) => (
              <span key={e} className={i === focus ? "font-semibold text-foreground" : ""}>
                {e}
              </span>
            ))}
          </div>
          <Slider value={[focus]} min={0} max={EFFORTS.length - 1} step={1} onValueChange={(v) => setFocus(Array.isArray(v) ? v[0] : (v as number))} aria-label="Effort level" />
        </div>
      </div>
      {error && <p className="rounded-md border border-rose-200 bg-rose-50 p-2 text-sm text-rose-800">{error}</p>}
      <p className="text-xs text-muted-foreground">
        No quality score: the app does not grade answers. Read them side by side and judge whether the extra spend bought a better answer.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5" data-testid="effort-grid">
        {view.map((r, i) => (
          <button
            key={r.effort}
            onClick={() => setFocus(i)}
            className={`flex flex-col gap-2 rounded-lg border bg-card p-3 text-left transition-colors ${i === focus ? "ring-2 ring-primary" : "hover:bg-muted/40"}`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm font-semibold">{r.effort}</span>
              <span className="font-mono text-xs">{r.costUsd === null ? "cost n/a" : fmtUsd(r.costUsd)}</span>
            </div>
            <div className="h-2 w-full rounded-sm bg-muted">
              <div className="h-full rounded-sm bg-sky-500" style={{ width: `${((r.output ?? 0) / maxOut) * 100}%` }} />
            </div>
            <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
              <span>{r.output === null ? "output n/a" : `${r.output.toLocaleString("en-US")} out`}</span>
              <span>{r.latencyMs === null ? "time n/a" : `${(r.latencyMs / 1000).toFixed(1)} s`}</span>
            </div>
            <p className={`whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground ${i === focus ? "" : "line-clamp-[12]"}`}>{r.answer}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

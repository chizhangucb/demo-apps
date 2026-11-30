"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SCRIPT } from "@/data/scenario";
import { addMeters, costUsd, fmtUsd, hitRate, totalInput, ZERO, type Meters } from "@/lib/cost";
import type { PrefixSnapshot } from "@/lib/diagnose";
import type { Side } from "@/lib/prompts";
import type { RunRecord, TurnRow } from "@/lib/types";

const SEG = [
  { key: "cacheRead", label: "Cache read", cls: "bg-emerald-500" },
  { key: "cacheWrite", label: "Cache write", cls: "bg-amber-400" },
  { key: "uncachedInput", label: "Uncached input", cls: "bg-rose-500" },
  { key: "output", label: "Output", cls: "bg-sky-500" },
] as const;

function segValue(m: Meters, key: (typeof SEG)[number]["key"]): number {
  return key === "cacheWrite" ? m.cacheWrite5m + m.cacheWrite1h : m[key];
}

function n(v: number) {
  return v.toLocaleString("en-US");
}

export function Legend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {SEG.map((s) => (
        <span key={s.key} className="inline-flex items-center gap-1.5">
          <span className={`size-2.5 rounded-sm ${s.cls}`} />
          {s.label}
        </span>
      ))}
    </div>
  );
}

function Bar({ m, scale }: { m: Meters; scale: number }) {
  const total = totalInput(m) + m.output;
  return (
    <div className="h-3 w-full rounded-sm bg-muted" title={`${n(total)} tokens`}>
      <div className="flex h-full overflow-hidden rounded-sm" style={{ width: `${Math.max(2, (total / scale) * 100)}%` }}>
        {SEG.map((s) => {
          const v = segValue(m, s.key);
          return v > 0 ? <div key={s.key} className={s.cls} style={{ width: `${(v / total) * 100}%` }} /> : null;
        })}
      </div>
    </div>
  );
}

function DiagBadge({ row }: { row: TurnRow }) {
  const k = row.diagnosis.kind;
  const cls =
    k === "hit"
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : k === "miss"
        ? "bg-rose-50 text-rose-800 border-rose-200"
        : "bg-muted text-muted-foreground border-border";
  return (
    <p className={`rounded-md border px-2 py-1 text-xs leading-snug ${cls}`} data-testid="diagnosis">
      <span className="font-medium">{row.diagnosis.source === "api" ? "Cache diagnostics: " : "Prefix diff: "}</span>
      {row.diagnosis.text}
    </p>
  );
}

function TurnCard({ row, scale, timed }: { row: TurnRow; scale: number; timed: boolean }) {
  const [open, setOpen] = useState(false);
  const m = row.meters;
  return (
    <div className="space-y-2 rounded-lg border bg-card p-3" data-testid={`turn-${row.side}-${row.turn}`}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium">Turn {row.turn + 1}</span>
        <span className="text-muted-foreground">
          effort {row.effort} · {row.apiCalls} call{row.apiCalls === 1 ? "" : "s"} · {row.toolCalls.length} tool call{row.toolCalls.length === 1 ? "" : "s"}
        </span>
      </div>
      <Bar m={m} scale={scale} />
      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 font-mono text-[11px] text-muted-foreground sm:grid-cols-3">
        <span>read {n(m.cacheRead)}</span>
        <span>write {n(m.cacheWrite5m + m.cacheWrite1h)}</span>
        <span>uncached {n(m.uncachedInput)}</span>
        <span>output {n(m.output)}</span>
        <span className="font-semibold text-foreground">{fmtUsd(row.costUsd)}</span>
        <span>{timed ? `${(row.latencyMs / 1000).toFixed(1)} s` : "time n/a"}</span>
      </div>
      <DiagBadge row={row} />
      <button className="text-xs text-muted-foreground underline underline-offset-2" onClick={() => setOpen((o) => !o)}>
        {open ? "Hide" : "Show"} conversation
      </button>
      {open && (
        <div className="space-y-1.5 text-xs">
          <p>
            <span className="font-medium">Customer:</span> {row.user}
          </p>
          <p className="whitespace-pre-wrap text-muted-foreground">
            <span className="font-medium text-foreground">Northwind Help:</span> {row.reply}
          </p>
          {row.toolCalls.length > 0 && <p className="font-mono text-[11px] text-muted-foreground">tools: {row.toolCalls.join(", ")}</p>}
        </div>
      )}
    </div>
  );
}

function totals(rows: TurnRow[]) {
  const m = rows.reduce((a, r) => addMeters(a, r.meters), ZERO);
  return { m, cost: costUsd(m), hit: hitRate(m), ms: rows.reduce((a, r) => a + r.latencyMs, 0) };
}

function SideColumn({ side, rows, scale, timed, pending }: { side: Side; rows: TurnRow[]; scale: number; timed: boolean; pending: boolean }) {
  const t = totals(rows);
  const title = side === "leaky" ? "Leaky setup" : "Tuned setup";
  const desc =
    side === "leaky"
      ? "Timestamp and request id in the system prompt, tools shuffled per request, effort switched between turns, planted anti-patterns, no cache_control."
      : "Static system prompt and stable tool order first, automatic caching on, effort fixed at low, anti-patterns removed, date passed in the conversation.";
  return (
    <Card className="min-w-0" data-testid={`side-${side}`}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className={`size-2.5 rounded-full ${side === "leaky" ? "bg-rose-500" : "bg-emerald-500"}`} />
          {title}
        </CardTitle>
        <CardDescription>{desc}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid={`totals-${side}`}>
          {[
            ["Total cost", fmtUsd(t.cost)],
            ["Cache hit rate", `${(t.hit * 100).toFixed(0)}%`],
            ["Output tokens", n(t.m.output)],
            ["Total time", timed ? `${(t.ms / 1000).toFixed(1)} s` : "n/a"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-md bg-muted/60 px-2 py-1.5">
              <dt className="text-[11px] text-muted-foreground">{k}</dt>
              <dd className="font-mono text-sm font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        {rows.map((r) => (
          <TurnCard key={r.turn} row={r} scale={scale} timed={timed} />
        ))}
        {pending && rows.length < SCRIPT.length && (
          <div className="animate-pulse rounded-lg border border-dashed p-3 text-xs text-muted-foreground">Turn {rows.length + 1} running against the API...</div>
        )}
      </CardContent>
    </Card>
  );
}

interface SideState {
  rows: TurnRow[];
  messages: unknown[];
  previousMessageId: string | null;
  previousPrefix: PrefixSnapshot | null;
}

export function RunView({ recorded, live, estimateUsd }: { recorded: RunRecord; live: boolean; estimateUsd: number }) {
  const [liveRun, setLiveRun] = useState<{ leaky: TurnRow[]; tuned: TurnRow[]; done: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = liveRun !== null && !liveRun.done;

  const view = liveRun ?? recorded;
  const timed = liveRun !== null || recorded.kind === "recorded";
  const scale = Math.max(1, ...[...view.leaky, ...view.tuned].map((r) => totalInput(r.meters) + r.meters.output));

  async function runLive() {
    setError(null);
    const start = await fetch("/api/run", { method: "POST" });
    const s = await start.json();
    if (!start.ok) return setError(s.error ?? "Could not start a run.");
    setLiveRun({ leaky: [], tuned: [], done: false });
    const state: Record<Side, SideState> = {
      leaky: { rows: [], messages: [], previousMessageId: null, previousPrefix: null },
      tuned: { rows: [], messages: [], previousMessageId: null, previousPrefix: null },
    };
    const one = async (side: Side) => {
      for (let turn = 0; turn < SCRIPT.length; turn++) {
        const st = state[side];
        const res = await fetch("/api/run-turn", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ticket: s.ticket, side, turn, messages: st.messages, previousMessageId: st.previousMessageId, previousPrefix: st.previousPrefix }),
        });
        const out = await res.json();
        if (!res.ok) throw new Error(`${side} turn ${turn + 1}: ${out.error ?? res.status}`);
        state[side] = { rows: [...st.rows, out.row], messages: out.messages, previousMessageId: out.lastMessageId, previousPrefix: out.lastPrefix };
        setLiveRun((cur) => (cur ? { ...cur, [side]: state[side].rows } : cur));
      }
    };
    try {
      await Promise.all([one("leaky"), one("tuned")]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLiveRun((cur) => (cur ? { ...cur, done: true } : cur));
    }
  }

  const label = liveRun
    ? running
      ? "Live run in progress"
      : "Live run"
    : recorded.kind === "recorded"
      ? `Recorded run, ${recorded.date}`
      : `Placeholder run, ${recorded.date}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-lg border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={liveRun ? "default" : recorded.kind === "recorded" ? "secondary" : "outline"} data-testid="run-label">
              {label}
            </Badge>
            <span className="text-xs text-muted-foreground">{recorded.model}, same 5-turn conversation on both sides</span>
          </div>
          {!liveRun && recorded.kind === "placeholder" && <p className="max-w-3xl text-xs text-amber-800">{recorded.note}</p>}
          <Legend />
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <Button onClick={runLive} disabled={!live || running} data-testid="run-live">
            {running ? "Running..." : "Run live"}
          </Button>
          <span className="text-[11px] text-muted-foreground">
            {live ? `Estimated cost about ${fmtUsd(estimateUsd)} (more if the tool loops run long). One run per minute.` : "Live mode needs ANTHROPIC_API_KEY on the server."}
          </span>
        </div>
      </div>
      {error && <p className="rounded-md border border-rose-200 bg-rose-50 p-2 text-sm text-rose-800">{error}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <SideColumn side="leaky" rows={view.leaky} scale={scale} timed={timed} pending={running} />
        <SideColumn side="tuned" rows={view.tuned} scale={scale} timed={timed} pending={running} />
      </div>
    </div>
  );
}

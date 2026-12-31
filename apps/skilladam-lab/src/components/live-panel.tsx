"use client";

import { useState } from "react";
import { Badge, Button } from "@/components/ui/button";
import { DiffView } from "@/components/diff-view";
import { ScoreBars } from "@/components/score-bars";
import { SCENARIOS } from "@/data/scenarios";
import type { DiffLine } from "@/lib/types";

const TASK_TITLES = ["Last item skipped", "Query built from input", "Save not awaited"];
const BUDGET = 6;

interface ScoreResult { scores: number[]; notes: string[]; total: number; model: string; calls: number; ms: number }
interface ImproveResult {
  proposal: { problem: string; fix: string };
  changed: number;
  retried: boolean;
  diff: DiffLine[];
  verdict: { accepted: boolean; message?: string };
  after: { scores: number[]; total: number; skill: string[] } | null;
  memory: { outcome: string; why: string };
  model: string;
  calls: number;
  ms: number;
}

async function post<T>(body: unknown): Promise<T> {
  const res = await fetch("/api/round", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: "The server sent something unreadable." }));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status}).`);
  return data as T;
}

export function LivePanel({ available }: { available: boolean }) {
  const [skill, setSkill] = useState(SCENARIOS[0].base.join("\n"));
  const [goal, setGoal] = useState(SCENARIOS[0].goal);
  const [phase, setPhase] = useState<"idle" | "scoring" | "improving" | "done" | "error">("idle");
  const [before, setBefore] = useState<ScoreResult | null>(null);
  const [imp, setImp] = useState<ImproveResult | null>(null);
  const [error, setError] = useState("");

  async function run() {
    setError("");
    setBefore(null);
    setImp(null);
    setPhase("scoring");
    try {
      const b = await post<ScoreResult>({ step: "score", skill, goal });
      setBefore(b);
      setPhase("improving");
      const i = await post<ImproveResult>({ step: "improve", skill, goal, budget: BUDGET, scores: b.scores, notes: b.notes, avoid: [] });
      setImp(i);
      setPhase("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Live round failed.");
      setPhase("error");
    }
  }

  const busy = phase === "scoring" || phase === "improving";
  const calls = (before?.calls ?? 0) + (imp?.calls ?? 0);
  const ms = (before?.ms ?? 0) + (imp?.ms ?? 0);

  return (
    <section aria-label="Live round" className="mt-12 border-t-2 border-ink pt-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold">One live round on your skill</h2>
        {before ? <Badge tone="live">LIVE CLAUDE</Badge> : <Badge tone={available ? "off" : "scripted"}>{available ? "READY" : "LIVE OFF: SCRIPTED ONLY"}</Badge>}
      </div>
      <p className="mt-2 max-w-3xl text-sm text-dim">
        A small recreation of SkillAdam&apos;s method, run on Claude, not the real tool. Claude works 3 built-in code review tasks (an off-by-one, a SQL injection, an unawaited save) using your skill, a judge scores each, a proposer edits your skill within a budget of {BUDGET} changed lines, the server checks the size in code, and the same 3 tasks are run again. About 10 calls, under a minute. The memory starts empty because this is round one. Your text goes to Claude and is not stored.
      </p>
      {!available && <p className="mt-2 text-sm text-pencil">Live mode is off on this deployment (no server key), so only the scripted replay above works. Nothing below will pretend otherwise.</p>}
      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_16rem]">
        <label className="block text-sm">
          <span className="font-medium">Your SKILL.md (up to 6000 characters; works best for code review skills)</span>
          <textarea value={skill} onChange={(e) => setSkill(e.target.value)} rows={9} maxLength={6000} className="scrawl mt-1 w-full rounded-sm border border-rule bg-sheet p-2 text-[12.5px] leading-5" />
        </label>
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="font-medium">Goal, one sentence</span>
            <textarea value={goal} onChange={(e) => setGoal(e.target.value)} rows={4} maxLength={200} className="mt-1 w-full rounded-sm border border-rule bg-sheet p-2 text-sm" />
          </label>
          <Button onClick={run} disabled={!available || busy || skill.trim().length < 10} className="w-full">
            {phase === "scoring" ? "Testing your skill..." : phase === "improving" ? "Improving and re-testing..." : "Run one live round"}
          </Button>
        </div>
      </div>
      {error && <p role="alert" className="mt-3 rounded-sm border border-pencil bg-del p-2 text-sm text-pencil">{error} The scripted replay above still works.</p>}
      {before && (
        <div className="fade-in mt-4 grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <h3 className="font-semibold">Before: your skill, total <span className="num">{before.total.toFixed(2)}</span></h3>
            <ScoreBars titles={TASK_TITLES} scores={before.scores} />
            <ul className="space-y-1 text-sm text-dim">{before.notes.map((n, i) => <li key={i}>{i + 1}. {n}</li>)}</ul>
          </div>
          {imp ? (
            <div className="fade-in space-y-3">
              <h3 className="font-semibold">
                After one edit: total <span className="num">{imp.after ? imp.after.total.toFixed(2) : "not re-tested"}</span>{" "}
                {imp.verdict.accepted ? <Badge tone="live">KEPT</Badge> : <Badge tone="scripted">REJECTED</Badge>}
              </h3>
              {imp.after && <ScoreBars titles={TASK_TITLES} scores={imp.after.scores} prev={before.scores} />}
              <p className="text-sm"><b>Problem seen:</b> {imp.proposal.problem}</p>
              <p className="text-sm"><b>Fix tried:</b> {imp.proposal.fix}</p>
              <p className="num text-sm">Changed {imp.changed} of {BUDGET} allowed lines{imp.retried ? " (first proposal was over budget, retried once)" : ""}.</p>
              {!imp.verdict.accepted && imp.verdict.message && <p className="text-sm text-pencil">{imp.verdict.message}</p>}
              <DiffView diff={imp.diff} />
              <p className="text-sm text-dim"><b className="text-ink">Memory entry:</b> {imp.memory.outcome}. {imp.memory.why}</p>
            </div>
          ) : phase === "improving" ? (
            <p className="text-sm text-dim">Proposing an edit and testing it...</p>
          ) : null}
        </div>
      )}
      {phase === "done" && before && imp && (
        <p className="num mt-3 text-xs text-dim">LIVE CLAUDE &middot; model {imp.model} &middot; {calls} calls &middot; {(ms / 1000).toFixed(1)} s</p>
      )}
    </section>
  );
}

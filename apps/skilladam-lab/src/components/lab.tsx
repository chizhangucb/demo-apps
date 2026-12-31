"use client";

import { useEffect, useMemo, useState } from "react";
import { SCENARIOS } from "@/data/scenarios";
import { runReplay } from "@/lib/replay";
import type { MemoryEntry } from "@/lib/types";
import { Badge, Button } from "@/components/ui/button";
import { DiffView } from "@/components/diff-view";
import { ScoreBars, TotalChart } from "@/components/score-bars";
import { LivePanel } from "@/components/live-panel";

const OUTCOME_STYLE: Record<MemoryEntry["outcome"], string> = {
  kept: "border-green text-green",
  mixed: "border-dim text-dim",
  reverted: "border-pencil text-pencil",
};

function Skill({ lines }: { lines: string[] }) {
  return (
    <pre className="scrawl overflow-x-auto rounded-sm border border-rule bg-sheet p-2 text-[12.5px] leading-5 whitespace-pre-wrap">
      {lines.map((l, i) => `${String(i + 1).padStart(2, " ")}  ${l}`).join("\n")}
    </pre>
  );
}

export function Lab({ liveAvailable }: { liveAvailable: boolean }) {
  const replays = useMemo(() => SCENARIOS.map(runReplay), []);
  const [si, setSi] = useState(0);
  const [round, setRound] = useState(0);
  const [playing, setPlaying] = useState(false);
  const rp = replays[si];
  const last = rp.sa.length - 1;
  const titles = rp.scenario.tasks.map((t) => t.title);
  const sa = rp.sa[round];
  const rw = rp.rw[round];
  const s = rp.summary;
  const running = playing && round < last;

  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setRound((r) => r + 1), 1600);
    return () => clearTimeout(t);
  }, [running, round]);

  const pick = (i: number) => {
    setSi(i);
    setRound(0);
    setPlaying(false);
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6">
      <header className="border-b-2 border-ink pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">SkillAdam Lab</h1>
          <Badge tone="scripted">SCRIPTED REPLAY</Badge>
        </div>
        <p className="mt-2 max-w-3xl text-[15px] text-dim">
          A skill is a short instruction file for an AI agent. SkillAdam improves one over several rounds: it tests the skill on tasks, remembers which fixes helped, and limits how many lines each round may change. Step through a replay below, with a plain &quot;rewrite the whole skill each round&quot; loop run on the same tasks beside it.
        </p>
        <p className="mt-2 max-w-3xl text-sm text-dim">
          Honest label: the replay scores are scripted for illustration, not measured and not from the paper. The diff, budget, gate and memory are real code running over that script. The real SkillAdam tool needs Python and a signed-in coding agent, so it cannot run on Vercel; the live round at the bottom is a small recreation of its method on Claude.
        </p>
      </header>

      <section aria-label="Replay controls" className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div role="tablist" aria-label="Skill" className="flex flex-wrap gap-2">
          {replays.map((r, i) => (
            <button
              key={r.scenario.id}
              role="tab"
              aria-selected={i === si}
              onClick={() => pick(i)}
              className={`rounded-sm border px-3 py-1.5 text-sm ${i === si ? "border-ink bg-ink text-sheet" : "border-rule bg-sheet hover:border-ink"}`}
            >
              {r.scenario.name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => { setPlaying(false); setRound((r) => Math.max(0, r - 1)); }} disabled={round === 0} aria-label="Previous round">Back</Button>
          <Button variant="ghost" onClick={() => { setPlaying(false); setRound((r) => Math.min(last, r + 1)); }} disabled={round === last} aria-label="Next round">Next round</Button>
          <Button onClick={() => { if (round >= last) setRound(0); setPlaying(!running); }}>{running ? "Pause" : "Play"}</Button>
          <input type="range" min={0} max={last} value={round} onChange={(e) => { setPlaying(false); setRound(Number(e.target.value)); }} aria-label="Round" className="w-40 accent-pencil" />
          <span className="num text-sm">Round {round} of {last}</span>
        </div>
      </section>

      <p className="mt-3 text-sm text-dim">
        <span className="font-medium text-ink">Goal:</span> {rp.scenario.goal} Test tasks: {rp.scenario.tasks.length}. Pencil tick = last round&apos;s score.
      </p>

      <section aria-label="Totals" className="mt-4 grid gap-4 rounded-sm border border-rule bg-sheet p-4 md:grid-cols-[auto_1fr] md:items-center">
        <TotalChart sa={rp.sa.map((r) => r.total)} rw={rp.rw.map((r) => r.total)} upTo={round} />
        <div className="space-y-1 text-sm">
          <p><span className="inline-block h-0.5 w-6 bg-pencil align-middle" /> <b>SkillAdam-style</b> total <span className="num">{sa.total.toFixed(2)}</span></p>
          <p><span className="inline-block h-0.5 w-6 border-t-2 border-dashed border-dim align-middle" /> <b>Rewrite everything</b> total <span className="num">{rw.total.toFixed(2)}</span></p>
          <p className="pt-1 text-dim">
            After {last} rounds: SkillAdam-style ends at <span className="num text-ink">{s.saFinal.toFixed(2)}</span> with {s.saRegressions} round{s.saRegressions === 1 ? "" : "s"} that went backwards, {s.rejected} edit{s.rejected === 1 ? "" : "s"} rejected by the gate and {s.saLines} lines changed in all. Rewrite-everything ends at <span className="num text-ink">{s.rwFinal.toFixed(2)}</span> with {s.rwRegressions} regression{s.rwRegressions === 1 ? "" : "s"} and {s.rwLines} lines changed. Numbers computed from the scripted data.
          </p>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section aria-label="SkillAdam-style loop" key={`sa${si}-${round}`} className="fade-in space-y-4 border-t-2 border-pencil pt-3">
          <h2 className="text-lg font-semibold">SkillAdam-style: memory and edit budget</h2>
          <ScoreBars titles={titles} scores={sa.scores} prev={round > 0 ? rp.sa[round - 1].scores : undefined} />
          {round === 0 ? (
            <p className="text-sm text-dim">Round 0 is the starting skill: vague, so it scores low everywhere. Press Next round.</p>
          ) : (
            <>
              <div className="space-y-1 text-sm">
                <p><b>Problem seen:</b> {sa.problem}</p>
                <p><b>Fix tried:</b> {sa.fix}</p>
              </div>
              <div className="rounded-sm border border-rule bg-sheet p-3 text-sm">
                <p className="num">Edit budget this round: <b>{sa.budget} lines</b> &middot; this edit changed <b>{sa.changed}</b></p>
                <p className="mt-1 text-dim">{sa.budgetWhy}</p>
                <p className="mt-2">
                  {sa.verdict.accepted ? <Badge tone="live">KEPT</Badge> : <Badge tone="scripted">REJECTED</Badge>}{" "}
                  <span className="num text-xs">proposal scored {(sa.proposalScores.reduce((a, b) => a + b, 0) / sa.proposalScores.length).toFixed(2)}</span>{" "}
                  {!sa.verdict.accepted && <span className="text-pencil">{sa.verdict.message} The skill stays as it was.</span>}
                </p>
              </div>
              <div>
                <h3 className="mb-1 text-sm font-semibold">Exact lines changed</h3>
                <DiffView diff={sa.diff} />
              </div>
            </>
          )}
          <div>
            <h3 className="mb-1 text-sm font-semibold">Memory of past fixes ({sa.memory.length})</h3>
            {sa.memory.length === 0 ? (
              <p className="text-sm text-dim">Empty. Each round adds what was tried and how it went, so a reverted fix is not repeated.</p>
            ) : (
              <ol className="space-y-2">
                {[...sa.memory].reverse().map((m) => (
                  <li key={m.id} className="rounded-sm border border-rule bg-sheet p-2 text-sm">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="num text-xs text-dim">round {m.round}</span>
                      <span className={`num rounded-sm border px-1.5 text-[11px] font-semibold uppercase ${OUTCOME_STYLE[m.outcome]}`}>{m.outcome}</span>
                    </p>
                    <p className="mt-1"><b>Problem:</b> {m.problem}</p>
                    <p><b>Fix:</b> {m.fix}</p>
                    <p className="text-dim">{m.why}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <details>
            <summary className="cursor-pointer text-sm font-semibold">Skill after this round ({sa.skill.length} lines)</summary>
            <div className="mt-1"><Skill lines={sa.skill} /></div>
          </details>
        </section>

        <section aria-label="Rewrite-everything loop" key={`rw${si}-${round}`} className="fade-in space-y-4 border-t-2 border-dim pt-3">
          <h2 className="text-lg font-semibold">Rewrite the whole skill each round</h2>
          <ScoreBars titles={titles} scores={rw.scores} prev={round > 0 ? rp.rw[round - 1].scores : undefined} />
          {round === 0 ? (
            <p className="text-sm text-dim">Same starting skill, same tasks. Each round the model rewrites the whole file, with no memory and no size limit.</p>
          ) : (
            <>
              <div className="rounded-sm border border-rule bg-sheet p-3 text-sm">
                <p className="num">Lines changed: <b>{rw.changed}</b> of {rw.skill.length}</p>
                <p className="mt-1">{rw.regressed ? <span className="text-pencil">Total went down this round, and the rewrite is kept anyway.</span> : <span className="text-dim">Always applied, no check.</span>}</p>
              </div>
              <div>
                <h3 className="mb-1 text-sm font-semibold">Exact lines changed</h3>
                <DiffView diff={rw.diff} />
              </div>
            </>
          )}
          <details>
            <summary className="cursor-pointer text-sm font-semibold">Skill after this round ({rw.skill.length} lines)</summary>
            <div className="mt-1"><Skill lines={rw.skill} /></div>
          </details>
        </section>
      </div>

      <LivePanel available={liveAvailable} />

      <footer className="mt-12 border-t-2 border-ink pt-4 text-sm text-dim" aria-label="Sources">
        <h2 className="mb-2 text-base font-semibold text-ink">Sources and credit</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            SkillAdam by Gaoyuan Li, Meihao Fan, Yizhe Liu, Shaolei Zhang, Ju Fan, Siyi Wang, Jiaheng Hou, Xudong Weng, Honghan Tian and Zang Li. Repo: <a className="underline" href="https://github.com/ruc-datalab/SkillAdam">ruc-datalab/SkillAdam</a> (MIT, copyright 2026 Tencent). Paper: <a className="underline" href="https://arxiv.org/abs/2609.08944">SkillAdam: Stable and Efficient Skill Evolution for Agents</a>.
          </li>
          <li>Found through <a className="underline" href="https://x.com/qingke_ai/status/2112744778953859500">this post</a> and the <a className="underline" href="https://qingkeai.online/blog/awesome-rsi">Awesome RSI</a> article.</li>
          <li>This is a fresh TypeScript recreation of the idea as the paper abstract describes it: a memory of identified problems and past fix outcomes, and an edit budget set by how steady recent gains are. The budget formula and every number here are our own. No SkillAdam code or prompts are copied. It makes no claim about the paper&apos;s results.</li>
          <li>Scripted: all replay scores, memory texts and edits. Live: the one round on Claude. Not possible here: the real tool, agent sign-in, the paper&apos;s seven benchmarks.</li>
        </ul>
      </footer>
    </main>
  );
}

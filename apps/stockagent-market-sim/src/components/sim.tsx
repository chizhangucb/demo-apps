"use client";

import { useEffect, useMemo, useState } from "react";
import { PriceChart, VolumeBars } from "@/components/chart";
import { EVENT_LABEL } from "@/lib/characters";
import { runComparison, type Comparison } from "@/lib/compare";
import { DEFAULT_TRADERS, mixTotal } from "@/lib/engine";
import { LIVE_DAYS, LIVE_SESSIONS, LIVE_TRADERS, runLive, type LiveMeta } from "@/lib/live";
import { CHARACTER_LABEL, CHARACTERS, EVENTS, type Character, type Config, type EventKind, type Mix, type Post } from "@/lib/types";

const PRESETS: { name: string; mix: Mix }[] = [
  { name: "Balanced crowd", mix: { conservative: 6, aggressive: 6, balanced: 6, growth: 6 } },
  { name: "Jumpy crowd", mix: { conservative: 2, aggressive: 14, balanced: 4, growth: 4 } },
  { name: "Cautious crowd", mix: { conservative: 14, aggressive: 2, balanced: 6, growth: 2 } },
  { name: "Growth crowd", mix: { conservative: 2, aggressive: 4, balanced: 4, growth: 14 } },
];

const DEFAULT: Config = {
  mix: PRESETS[0].mix,
  event: "rate-hike",
  eventDay: 10,
  seed: 42,
  days: 30,
  sessionsPerDay: 3,
  eventMode: "belief",
};

const CHAR_DOT: Record<Character | "wire", string> = {
  conservative: "bg-sky-400",
  aggressive: "bg-rose-400",
  balanced: "bg-emerald-400",
  growth: "bg-violet-400",
  wire: "bg-amber",
};

const money = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 0 });
const signed = (v: number, d = 1) => `${v >= 0 ? "+" : ""}${v.toFixed(d)}%`;

export function Sim() {
  const [draft, setDraft] = useState<Config>(DEFAULT);
  const [config, setConfig] = useState<Config>(DEFAULT);
  const scripted = useMemo(() => runComparison(config), [config]);
  const [view, setView] = useState<"scripted" | "live">("scripted");
  const [live, setLive] = useState<{ cmp: Comparison; meta: LiveMeta } | null>(null);
  const [liveState, setLiveState] = useState<"idle" | "running" | "error">("idle");
  const [liveError, setLiveError] = useState("");
  const [liveOn, setLiveOn] = useState<boolean | null>(null);
  const [day, setDay] = useState(DEFAULT.eventDay);
  const [forumSide, setForumSide] = useState<"with" | "without">("with");

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((j) => setLiveOn(Boolean(j.live)))
      .catch(() => setLiveOn(false));
  }, []);

  const showLive = view === "live" && live !== null;
  const cmp = showLive ? live.cmp : scripted;
  const cfg = cmp.withEvent.config;
  const total = mixTotal(draft.mix);
  const dayIdx = Math.min(day, cmp.withEvent.days.length) - 1;
  const forumRun = forumSide === "with" ? cmp.withEvent : cmp.without;
  const posts: Post[] = forumRun.days[dayIdx]?.posts ?? [];
  const wire = posts.filter((p) => p.trader < 0);
  const chatter = posts.filter((p) => p.trader >= 0);
  const a = cmp.withEvent.days[dayIdx];
  const b = cmp.without.days[dayIdx];
  const last = cmp.withEvent.days.at(-1)!;
  const lastB = cmp.without.days.at(-1)!;
  const delta = ((last.close - lastB.close) / lastB.close) * 100;

  function run() {
    if (total !== DEFAULT_TRADERS) return;
    setConfig(draft);
    setView("scripted");
    setDay(Math.min(draft.eventDay, draft.days));
  }

  async function runLiveNow() {
    setLiveState("running");
    setLiveError("");
    try {
      const out = await runLive(config);
      setLive({ cmp: out.comparison, meta: out.meta });
      setView("live");
      setDay(out.comparison.withEvent.config.eventDay);
      setLiveState("idle");
    } catch (e) {
      setLiveError(e instanceof Error ? e.message : "The live run failed.");
      setLiveState("error");
      setView("scripted");
    }
  }

  const setMix = (c: Character, v: number) => setDraft((d) => ({ ...d, mix: { ...d.mix, [c]: Math.max(0, v) } }));

  return (
    <main className="board mx-auto max-w-[1180px] px-4 pb-16 pt-6 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
        <div>
          <p className="num text-xs uppercase tracking-[0.25em] text-dim">simulated exchange / one stock, 24 traders</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">StockAgent Market Sim</h1>
          <p className="mt-2 max-w-2xl text-sm text-dim">
            Pick a crowd, drop in news, and watch the traders post on a shared forum, trade each other and move the price. Then the same market replays without the news.
          </p>
        </div>
        <div className="text-right">
          <p className="num text-xs uppercase tracking-widest text-dim">ACME on day {cfg.days}</p>
          <p className="num text-4xl font-semibold text-amber">{last.close.toFixed(2)}</p>
          <p className={`num text-sm ${delta < 0 ? "text-bear" : delta > 0 ? "text-bull" : "text-dim"}`}>
            {signed(delta, 2)} vs no-event run ({lastB.close.toFixed(2)})
          </p>
        </div>
      </header>

      <section className="mt-5 rounded-lg border border-rule bg-panel p-4" aria-label="Setup">
        <div className="flex flex-wrap items-center gap-2">
          <span className="num mr-1 text-xs uppercase tracking-widest text-dim">Crowd</span>
          {PRESETS.map((p) => (
            <button key={p.name} onClick={() => setDraft((d) => ({ ...d, mix: p.mix }))} className="rounded border border-rule px-2.5 py-1 text-xs text-dim hover:border-amber hover:text-white">
              {p.name}
            </button>
          ))}
          <span className={`num ml-auto text-xs ${total === DEFAULT_TRADERS ? "text-dim" : "text-bear"}`}>
            {total} of {DEFAULT_TRADERS} traders
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CHARACTERS.map((c) => (
            <div key={c} className="rounded border border-rule p-2">
              <div className="flex items-center gap-2 text-sm">
                <span className={`inline-block h-2 w-2 rounded-full ${CHAR_DOT[c]}`} />
                {CHARACTER_LABEL[c]}
              </div>
              <div className="mt-2 flex items-center justify-between">
                <button aria-label={`Fewer ${CHARACTER_LABEL[c]}`} onClick={() => setMix(c, draft.mix[c] - 1)} className="h-8 w-8 rounded border border-rule text-lg hover:border-amber">
                  -
                </button>
                <span className="num text-2xl">{draft.mix[c]}</span>
                <button aria-label={`More ${CHARACTER_LABEL[c]}`} onClick={() => setMix(c, draft.mix[c] + 1)} disabled={total >= DEFAULT_TRADERS} className="h-8 w-8 rounded border border-rule text-lg hover:border-amber disabled:opacity-30">
                  +
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-xs text-dim">
            News event
            <select value={draft.event} onChange={(e) => setDraft((d) => ({ ...d, event: e.target.value as EventKind }))} className="mt-1 block rounded border border-rule bg-ink px-2 py-2 text-sm text-white">
              {EVENTS.map((ev) => (
                <option key={ev} value={ev}>
                  {EVENT_LABEL[ev]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-dim">
            Lands on day
            <input type="number" min={2} max={28} value={draft.eventDay} onChange={(e) => setDraft((d) => ({ ...d, eventDay: Math.min(28, Math.max(2, Math.round(Number(e.target.value)) || 2)) }))} className="num mt-1 block w-20 rounded border border-rule bg-ink px-2 py-2 text-sm text-white" />
          </label>
          <label className="text-xs text-dim">
            Seed
            <input type="number" value={draft.seed} onChange={(e) => setDraft((d) => ({ ...d, seed: Math.floor(Number(e.target.value) || 0) }))} className="num mt-1 block w-24 rounded border border-rule bg-ink px-2 py-2 text-sm text-white" />
          </label>
          <button onClick={run} disabled={total !== DEFAULT_TRADERS} className="rounded bg-amber px-5 py-2 text-sm font-semibold text-ink hover:brightness-110 disabled:opacity-40">
            Run market
          </button>
          <button
            onClick={() => setDraft((d) => ({ ...d, seed: Math.floor(Math.random() * 9999) }))}
            className="rounded border border-rule px-3 py-2 text-xs text-dim hover:border-amber hover:text-white"
          >
            New seed
          </button>
        </div>
      </section>

      <section className="mt-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`num rounded px-2 py-0.5 text-[11px] font-semibold tracking-widest ${showLive ? "bg-bull text-ink" : "bg-rule text-white"}`}>{showLive ? "LIVE CLAUDE" : "SCRIPTED"}</span>
          <span className="text-xs text-dim">
            {showLive
              ? `${cfg.mix && mixTotal(cfg.mix)} Claude traders, ${cfg.days} days of ${cfg.sessionsPerDay} sessions, ${live!.meta.calls} calls in ${live!.meta.seconds} s on ${live!.meta.model}`
              : `${DEFAULT_TRADERS} rule-based traders, ${cfg.days} days of ${cfg.sessionsPerDay} sessions, matching runs in your browser`}
          </span>
          <div className="ml-auto flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-5 bg-amber" /> with {EVENT_LABEL[cfg.event].toLowerCase()}</span>
            <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-5 border-t-2 border-dashed border-tape" /> without</span>
          </div>
        </div>
        <div className="mt-2 rounded-lg border border-rule bg-panel p-3">
          <PriceChart cmp={cmp} day={day} onDay={setDay} />
          <p className="mt-2 text-xs text-dim">Click a day to read its forum and see its numbers.</p>
        </div>
        <p className="mt-3 text-sm">{cmp.summary}</p>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <section className="rounded-lg border border-rule bg-panel p-4" aria-label="Forum">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Forum, day {day}</h2>
            <div className="flex gap-1 text-xs">
              {(["with", "without"] as const).map((s) => (
                <button key={s} onClick={() => setForumSide(s)} className={`rounded px-2 py-1 ${forumSide === s ? "bg-rule text-white" : "text-dim hover:text-white"}`}>
                  {s === "with" ? "With event" : "Without"}
                </button>
              ))}
            </div>
          </div>
          <p className="num mt-1 text-xs text-dim">
            close {a?.close.toFixed(2)} with / {b?.close.toFixed(2)} without, volume {a?.volume} / {b?.volume} shares
          </p>
          <ul className="mt-3 max-h-[420px] space-y-2 overflow-auto pr-1">
            {wire.map((p, i) => (
              <li key={`w${i}`} className="post-in rounded border border-amber/60 bg-amber/10 p-2 text-sm">
                <span className="num mr-2 text-[11px] font-semibold tracking-widest text-amber">WIRE</span>
                {p.text}
              </li>
            ))}
            {chatter.map((p) => (
              <li key={p.trader} className="post-in flex gap-2 rounded border border-rule p-2 text-sm" style={{ borderLeft: `3px solid ${p.sentiment < -0.2 ? "#ff6b5e" : p.sentiment > 0.2 ? "#6fd08c" : "#8a94a6"}` }}>
                <span className={`mt-1.5 inline-block h-2 w-2 shrink-0 rounded-full ${CHAR_DOT[p.character]}`} />
                <div className="min-w-0">
                  <div className="num text-[11px] text-dim">
                    #{p.trader} {p.character !== "wire" && CHARACTER_LABEL[p.character]}, mood {signed(p.sentiment * 100, 0)}
                  </div>
                  {p.text}
                </div>
              </li>
            ))}
            {!posts.length && <li className="text-sm text-dim">No posts yet for this day.</li>}
          </ul>
        </section>

        <section className="rounded-lg border border-rule bg-panel p-4" aria-label="Comparison">
          <h2 className="text-lg font-semibold">Same market, with and without</h2>
          <p className="mt-1 text-xs text-dim">Mean final wealth per trader, at the final price.</p>
          <table className="num mt-3 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-dim">
                <th className="py-1 font-normal">Character</th>
                <th className="py-1 text-right font-normal">With</th>
                <th className="py-1 text-right font-normal">Without</th>
                <th className="py-1 text-right font-normal">Diff</th>
              </tr>
            </thead>
            <tbody>
              {cmp.rows.map((r) => (
                <tr key={r.character} className="border-t border-rule">
                  <td className="py-1.5">
                    <span className={`mr-2 inline-block h-2 w-2 rounded-full ${CHAR_DOT[r.character]}`} />
                    {CHARACTER_LABEL[r.character]} ({r.count})
                  </td>
                  <td className="text-right">{money(r.withEvent)}</td>
                  <td className="text-right">{money(r.without)}</td>
                  <td className={`text-right ${r.diffPct < -0.05 ? "text-bear" : r.diffPct > 0.05 ? "text-bull" : "text-dim"}`}>{signed(r.diffPct, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="num mt-4 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded border border-rule p-2"><dt className="text-dim">Biggest gap</dt><dd className="text-base">{cmp.maxGapDay ? `${signed(cmp.maxGapPct)} on d${cmp.maxGapDay}` : "none"}</dd></div>
            <div className="rounded border border-rule p-2"><dt className="text-dim">First differs</dt><dd className="text-base">{cmp.divergeDay ? `day ${cmp.divergeDay}` : "never"}</dd></div>
            <div className="rounded border border-rule p-2"><dt className="text-dim">Shares traded</dt><dd className="text-base">{money(cmp.withEvent.totalVolume)} / {money(cmp.without.totalVolume)}</dd></div>
            <div className="rounded border border-rule p-2"><dt className="text-dim">Trades</dt><dd className="text-base">{cmp.withEvent.trades.length} / {cmp.without.trades.length}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-dim">Shares traded per day (amber with the event, teal without)</p>
          <VolumeBars cmp={cmp} />
        </section>
      </div>

      <section className="mt-5 rounded-lg border border-rule bg-panel p-4" aria-label="Live Claude run">
        <h2 className="text-lg font-semibold">Short live market with Claude</h2>
        <p className="mt-1 text-sm text-dim">
          {LIVE_TRADERS} traders (your mix scaled down) for {LIVE_DAYS} days of {LIVE_SESSIONS} sessions, with the news landing on day 2 and the same crowd replayed without it. Each session is one call: Claude reads the prices, news and forum and returns every trader&apos;s order and post. About 16 calls, around 30 to 60 seconds. The scripted run above is the default and needs no key.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button onClick={runLiveNow} disabled={liveState === "running" || liveOn === false} className="rounded bg-tape px-4 py-2 text-sm font-semibold text-ink hover:brightness-110 disabled:opacity-40">
            {liveState === "running" ? "Claude is trading..." : "Run a short live market with Claude"}
          </button>
          {live && (
            <div className="flex gap-1 text-xs">
              {(["scripted", "live"] as const).map((v) => (
                <button key={v} onClick={() => setView(v)} className={`rounded px-2 py-1 ${view === v ? "bg-rule text-white" : "text-dim hover:text-white"}`}>
                  {v === "live" ? "Show live result" : "Show scripted"}
                </button>
              ))}
            </div>
          )}
          {liveOn === false && <span className="text-xs text-dim">Live mode is off on this server (no gateway token), so only the scripted run is available.</span>}
          {liveState === "error" && <span className="text-xs text-bear">{liveError} Showing the scripted run.</span>}
        </div>
      </section>

      <footer className="mt-8 border-t border-rule pt-4 text-xs text-dim">
        <p>
          A fresh recreation of the idea in{" "}
          <a className="text-amber underline" href="https://arxiv.org/abs/2407.18957" target="_blank" rel="noreferrer">
            When AI Meets Finance (StockAgent)
          </a>{" "}
          by Chong Zhang, Xinyi Liu, Zhongmou Zhang, Mingyu Jin and colleagues (ACM TIST), whose code is at{" "}
          <a className="text-amber underline" href="https://github.com/MingyuJ666/Stockagent" target="_blank" rel="noreferrer">
            MingyuJ666/Stockagent
          </a>
          . That repo has no license, so no code or images are copied: the engine, characters and numbers here are our own, and none of the paper&apos;s results are reproduced.
        </p>
        <p className="mt-2">
          Scripted: the default run uses rules and seeded noise per character, forum posts come from templates, and the matching is a real call auction in your browser. Live Claude: only the short run above, 6 traders over 4 days, called through Vercel AI Gateway. A toy market with made-up money, not investment advice. Idea found via{" "}
          <a className="text-amber underline" href="https://x.com/_zheergen/status/2110323328044974147" target="_blank" rel="noreferrer">
            this post
          </a>
          .
        </p>
      </footer>
    </main>
  );
}

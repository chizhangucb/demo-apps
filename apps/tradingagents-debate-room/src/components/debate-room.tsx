"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ABSTAINERS, ORDER, ROLES } from "@/lib/desk";
import { SAMPLE_TICKERS, SYMBOL_RE } from "@/lib/symbols";
import type { Mode, Snapshot, Turn } from "@/lib/types";

const SIDE_STYLE: Record<string, string> = {
  analyst: "border-sky-500/40 text-sky-300",
  bull: "border-emerald-500/50 text-emerald-300",
  bear: "border-rose-500/50 text-rose-300",
  trader: "border-violet-400/50 text-violet-300",
  risk: "border-orange-400/40 text-orange-300",
  pm: "border-amber-400/70 text-amber-300",
};

const RATING_STYLE = { BUY: "text-emerald-300 border-emerald-400", HOLD: "text-amber-300 border-amber-400", SELL: "text-rose-300 border-rose-400" } as const;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function DebateRoom() {
  const [input, setInput] = useState("NVDA");
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [mode, setMode] = useState<Mode | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [live, setLive] = useState<boolean | null>(null);
  const runId = useRef(0);
  const pausedRef = useRef(false);
  const skipRef = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((j) => setLive(Boolean(j.live)))
      .catch(() => setLive(false));
  }, []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns]);

  const waitWhilePaused = async (id: number) => {
    while (pausedRef.current && runId.current === id) await sleep(150);
  };

  const run = useCallback(async (raw: string) => {
    const ticker = raw.trim().toUpperCase();
    const id = ++runId.current;
    setError(null);
    setNotice(null);
    setTurns([]);
    setSnap(null);
    setMode(null);
    setPaused(false);
    pausedRef.current = false;
    skipRef.current = false;
    if (!SYMBOL_RE.test(ticker)) {
      setError("Type a ticker like NVDA (letters, dots and dashes, up to 10).");
      return;
    }
    setRunning(true);
    let res: Response;
    let room: { error?: string; snapshot?: Snapshot; scripted?: Turn[] };
    try {
      res = await fetch(`/api/room?ticker=${ticker}`);
      room = await res.json();
    } catch {
      if (runId.current === id) {
        setError("Could not load the room. Check your connection.");
        setRunning(false);
      }
      return;
    }
    if (runId.current !== id) return;
    if (!res.ok || !room.snapshot || !room.scripted) {
      setError(room.error ?? "Could not load the room.");
      setRunning(false);
      return;
    }
    setSnap(room.snapshot);
    const scripted: Turn[] = room.scripted;

    const playScripted = async () => {
      setMode("scripted");
      setTurns([]);
      for (let i = 0; i < scripted.length; i++) {
        if (runId.current !== id) return;
        await waitWhilePaused(id);
        if (!skipRef.current) await sleep(1100);
        if (runId.current !== id) return;
        setTurns(scripted.slice(0, i + 1));
      }
    };

    const forced = new URLSearchParams(window.location.search).get("mode") === "scripted";
    if (forced) {
      setNotice("Scripted run: forced with ?mode=scripted.");
      await playScripted();
    } else {
      let ticket: string | null = null;
      let why = "";
      try {
        const s = await fetch("/api/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ticker }) });
        const j = await s.json();
        if (s.ok) ticket = j.ticket;
        else why = j.error ?? "Live mode is not available.";
      } catch {
        why = "Could not reach the live route.";
      }
      if (!ticket) {
        setNotice(`Scripted run: ${why}`);
        await playScripted();
      } else {
        setMode("live");
        const acc: Turn[] = [];
        try {
          for (let i = 0; i < ORDER.length; i++) {
            if (runId.current !== id) return;
            await waitWhilePaused(id);
            const t = await fetch("/api/turn", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ticket, transcript: acc }) });
            const j = await t.json();
            if (runId.current !== id) return;
            if (!t.ok) throw new Error(j.error ?? "turn failed");
            acc.push(j.turn);
            setTurns([...acc]);
          }
        } catch (e) {
          if (runId.current !== id) return;
          setNotice(`Scripted run: the live desk stopped (${e instanceof Error ? e.message : "error"}). Replaying the scripted desk.`);
          await playScripted();
        }
      }
    }
    if (runId.current === id) setRunning(false);
  }, []);

  const skip = () => {
    skipRef.current = true;
  };
  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  };

  const spoken = new Set(turns.map((t) => t.role));
  const nextRole = running && turns.length < ORDER.length ? ORDER[turns.length] : null;
  const memo = turns.find((t) => t.memo)?.memo;
  const votes = turns.filter((t) => ROLES[t.role].side === "risk").length;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-4 px-4 py-5">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">TradingAgents Debate Room</h1>
          <p className="text-sm text-slate-400">Type a ticker. A desk of analyst, bull, bear and risk agents argues it out and ends in a memo.</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {mode && (
            <span data-testid="mode-badge" className={`rounded border px-2 py-1 font-semibold ${mode === "live" ? "border-emerald-500 text-emerald-300" : "border-slate-500 text-slate-300"}`}>
              {mode === "live" ? "LIVE" : "SCRIPTED"}
            </span>
          )}
          <span className="rounded border border-amber-500/60 px-2 py-1 font-semibold text-amber-300">Not financial advice</span>
        </div>
      </header>

      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(input);
        }}
      >
        <input
          aria-label="Ticker"
          value={input}
          onChange={(e) => setInput(e.target.value.toUpperCase())}
          maxLength={10}
          className="mono-fig w-32 rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-400"
        />
        <button type="submit" disabled={running} className="rounded bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">
          {running ? "Debating" : "Start debate"}
        </button>
        <button type="button" onClick={togglePause} disabled={!running} className="rounded border border-slate-700 px-3 py-2 text-sm disabled:opacity-40">
          {paused ? "Resume" : "Pause"}
        </button>
        <button type="button" onClick={skip} disabled={!running || mode !== "scripted"} className="rounded border border-slate-700 px-3 py-2 text-sm disabled:opacity-40">
          Skip to memo
        </button>
        <span className="ml-2 flex flex-wrap gap-1 text-xs text-slate-500">
          Samples:
          {SAMPLE_TICKERS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setInput(t);
                run(t);
              }}
              className="mono-fig rounded border border-slate-800 px-2 py-0.5 text-slate-300 hover:border-slate-500"
            >
              {t}
            </button>
          ))}
        </span>
        {live === false && !mode && <span className="text-xs text-slate-500">No server key: runs are scripted.</span>}
      </form>

      {error && (
        <p role="alert" className="rounded border border-rose-500/50 bg-rose-950/40 px-3 py-2 text-sm text-rose-200">
          {error} Try {SAMPLE_TICKERS.join(", ")}.
        </p>
      )}
      {notice && <p className="rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-300">{notice}</p>}

      <section aria-label="Desk" className="flex flex-wrap gap-2">
        {[...ORDER.filter((r) => r !== "bull2"), ...ABSTAINERS].map((r) => {
          const info = ROLES[r];
          const done = spoken.has(r) || (r === "bull" && spoken.has("bull2"));
          const speaking = nextRole === r || (r === "bull" && nextRole === "bull2");
          return (
            <div key={r} className={`rounded border px-2.5 py-1.5 text-xs ${SIDE_STYLE[info.side]} ${info.abstains ? "opacity-40" : ""} ${speaking ? "bg-slate-800 ring-1 ring-amber-400" : "bg-slate-900"}`}>
              <div className="font-semibold">{info.name}</div>
              <div className="text-slate-500">{info.abstains ? "no data, abstains" : speaking ? "speaking" : done ? "done" : "waiting"}</div>
            </div>
          );
        })}
      </section>

      <div className="grid flex-1 gap-4 md:grid-cols-[1fr_280px]">
        <section aria-label="Transcript" className="flex min-h-[360px] flex-col gap-3 rounded border border-slate-800 bg-slate-950/60 p-3">
          {!turns.length && !running && <p className="text-sm text-slate-500">The desk is quiet. Press Start debate.</p>}
          {turns.map((t, i) => (
            <article key={i} className={`speak-in rounded border-l-2 bg-slate-900/70 px-3 py-2 ${SIDE_STYLE[ROLES[t.role].side]}`}>
              <div className="text-xs font-semibold uppercase tracking-wide">{ROLES[t.role].name}</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-200">{t.text}</p>
            </article>
          ))}
          {nextRole && <p className="text-xs text-slate-500">{ROLES[nextRole].name} is thinking...</p>}
          <div ref={endRef} />
        </section>

        <aside className="flex flex-col gap-4">
          <div className="rounded border border-slate-800 bg-slate-950/60 p-3 text-sm" aria-label="Sample data">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Sample data</h2>
            {snap ? (
              <dl className="mono-fig grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                {(
                  [
                    ["Close", snap.close],
                    ["1 month", `${snap.ret1m}%`],
                    ["3 months", `${snap.ret3m}%`],
                    ["1 year", `${snap.ret1y}%`],
                    ["52w high", snap.high52],
                    ["52w low", snap.low52],
                    ["SMA 50", snap.sma50],
                    ["SMA 200", snap.sma200],
                    ["RSI 14", snap.rsi14],
                    ["Vol 30d", `${snap.vol30}%`],
                    ["Max drawdown", `${snap.maxDrawdown1y}%`],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="text-right text-slate-200">{v}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-xs text-slate-500">Loads when a debate starts.</p>
            )}
            {snap && (
              <p className="mt-2 text-xs text-slate-500">
                {snap.ticker} ({snap.name}), sample as of {snap.asOf}. Not live prices. Source: {snap.source}.
              </p>
            )}
          </div>

          <div data-testid="memo" className="rounded border border-amber-500/40 bg-slate-950/60 p-3 text-sm" aria-label="Memo">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-300">Memo</h2>
            {memo ? (
              <div className="speak-in space-y-2">
                <div className={`inline-block rounded border-2 px-3 py-1 text-2xl font-bold tracking-widest ${RATING_STYLE[memo.rating]}`}>{memo.rating}</div>
                <p className="text-slate-200">{memo.thesis}</p>
                <ul className="list-disc space-y-1 pl-4 text-xs text-slate-300">
                  {memo.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
                <p className="text-xs text-slate-400">Size: {memo.size}</p>
                <p className="text-xs text-slate-400">Would change my mind: {memo.changeMyMind}</p>
                <p className="text-xs text-slate-500">Risk debaters heard: {votes} of 3.</p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">The portfolio manager speaks last.</p>
            )}
          </div>
        </aside>
      </div>

      <footer className="border-t border-slate-800 pt-3 text-xs text-slate-500">
        Not financial advice. A demo recreation of the desk in the paper{" "}
        <a className="underline" href="https://arxiv.org/abs/2412.20138">arxiv 2412.20138</a>; TradingAgents by{" "}
        <a className="underline" href="https://github.com/TauricResearch/TradingAgents">TauricResearch</a> is Apache-2.0. Market data is a small fixed sample, not live.
      </footer>
    </main>
  );
}

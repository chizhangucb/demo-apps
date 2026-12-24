"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import precomputed from "../../data/precomputed.json";
import { pct, ratio } from "@/lib/format";
import {
  DEFAULT_SELECTION, MEASURES, NAMES, OBJECTIVES, PRESETS,
  isValidSelection, scriptedKey, selectionHint, toggleTicker,
} from "@/lib/selection";
import type { Measure, Objective, Result } from "@/lib/types";
import { FrontierChart } from "./frontier-chart";
import { WeightsChart } from "./weights-chart";

const SCRIPTED = precomputed.cases as unknown as Record<string, Result>;

type Notice = { kind: "scripted"; reason: string } | null;

export function FrontierApp() {
  const [selected, setSelected] = useState<string[]>(DEFAULT_SELECTION);
  const [measure, setMeasure] = useState<Measure>("variance");
  const [objective, setObjective] = useState<Objective>("maxsharpe");
  const [result, setResult] = useState<Result | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const forceScripted = useRef(false);
  const seq = useRef(0);

  const showScripted = useCallback((m: Measure, o: Objective, reason: string) => {
    setSelected(DEFAULT_SELECTION);
    setResult(SCRIPTED[scriptedKey(m, o)]);
    setNotice({ kind: "scripted", reason });
    setError(null);
  }, []);

  const solve = useCallback(
    async (tickers: string[], m: Measure, o: Objective) => {
      const id = ++seq.current;
      setBusy(true);
      setError(null);
      if (forceScripted.current) {
        showScripted(m, o, "Forced with ?mode=scripted. These frontiers were precomputed offline for the default selection.");
        setBusy(false);
        return;
      }
      try {
        const res = await fetch("/api/optimize", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ tickers, measure: m, objective: o }),
        });
        const body = await res.json();
        if (id !== seq.current) return;
        if (res.status === 400) {
          setError(body.message ?? "Bad request");
        } else if (!res.ok || !body.ok) {
          throw new Error(body.message ?? `HTTP ${res.status}`);
        } else {
          setResult(body as Result);
          setNotice(null);
        }
      } catch (e) {
        if (id !== seq.current) return;
        showScripted(m, o, `The live solver did not answer (${e instanceof Error ? e.message : "error"}). Showing frontiers precomputed offline for the default selection, so your picks were reset.`);
      } finally {
        if (id === seq.current) setBusy(false);
      }
    },
    [showScripted],
  );

  useEffect(() => {
    forceScripted.current = new URLSearchParams(window.location.search).get("mode") === "scripted";
  }, []);

  useEffect(() => {
    seq.current += 1; // an older request that fails after this must not reset the new picks
    if (!isValidSelection(selected)) return;
    const t = setTimeout(() => solve(selected, measure, objective), 150);
    return () => clearTimeout(t);
  }, [selected, measure, objective, solve]);

  const valid = isValidSelection(selected);
  const stale = busy || !valid;
  const chosen = result ? (result.chosen === "minrisk" ? result.minRisk : result.maxSharpe) : null;
  const live = result?.source === "live";

  return (
    <main className="mx-auto max-w-[1180px] px-5 pb-10 pt-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-4">
        <div>
          <p className="figures text-xs uppercase tracking-[0.18em] text-muted">Riskfolio frontier</p>
          <h1 className="display text-4xl font-semibold leading-tight">Frontier Desk</h1>
          <p className="mt-1 max-w-xl text-muted">Pick 5 to 8 assets, a risk measure and an objective. A Python function solves the long-only efficient frontier and marks the portfolio it picks.</p>
        </div>
        {result && (
          <span className={`figures border-2 px-3 py-1 text-sm font-semibold ${live ? "border-calm text-calm" : "border-pick text-pick"}`} data-testid="badge">
            {live ? "LIVE" : "SCRIPTED"}
          </span>
        )}
      </header>

      <section className="mb-6 grid gap-5 bg-sheet p-4 ring-1 ring-rule md:grid-cols-[1.6fr_1fr]" aria-label="Controls">
        <div>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Assets</h2>
            <span className={`figures text-xs ${valid ? "text-muted" : "text-pick"}`} data-testid="hint">{selectionHint(selected)}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((t) => {
              const on = selected.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  title={NAMES[t]}
                  onClick={() => setSelected((s) => toggleTicker(s, t))}
                  className={`figures border px-3 py-1.5 text-[13px] font-medium ${on ? "border-ink bg-ink text-sheet" : "border-rule bg-sheet text-ink hover:border-ink"}`}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </div>
        <div className="space-y-3">
          <Segmented label="Risk measure" value={measure} options={MEASURES} onChange={setMeasure} />
          <Segmented label="Objective" value={objective} options={OBJECTIVES} onChange={setObjective} />
          <button
            type="button"
            disabled={!valid || busy}
            onClick={() => solve(selected, measure, objective)}
            className="figures w-full bg-pick px-4 py-2 text-sm font-semibold text-sheet disabled:opacity-40"
          >
            {busy ? "Solving..." : "Optimize"}
          </button>
        </div>
      </section>

      {error && <p role="alert" className="mb-4 border-l-4 border-pick bg-pick-soft px-3 py-2 text-sm">{error}</p>}
      {notice && <p role="status" className="mb-4 border-l-4 border-pick bg-pick-soft px-3 py-2 text-sm">{notice.reason}</p>}

      {result && chosen ? (
        <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
          <section className="bg-sheet p-4 ring-1 ring-rule" aria-label="Efficient frontier">
            <h2 className="display mb-1 text-xl font-semibold">Efficient frontier</h2>
            <p className="mb-2 text-xs text-muted">25 portfolios, each the lowest {result.riskLabel.toLowerCase()} for its return. Hollow dots are the single assets.</p>
            <FrontierChart r={result} stale={stale} />
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted" aria-label="Legend">
              <li><span className="figures">&#9675;</span> single asset</li>
              <li><span className="figures text-calm">&#9671;</span> min risk</li>
              <li><span className="figures text-calm">&#9633;</span> max Sharpe</li>
              <li><span className="figures text-pick">&#9678;</span> chosen portfolio</li>
            </ul>
          </section>
          <section className="space-y-5 bg-sheet p-4 ring-1 ring-rule" aria-label="Chosen portfolio">
            <div>
              <h2 className="display text-xl font-semibold">{result.chosen === "minrisk" ? "Minimum risk" : "Maximum Sharpe"} portfolio</h2>
              <p className="text-xs text-muted">{MEASURES.find((m) => m.id === result.measure)?.label} measure, long-only, fully invested</p>
            </div>
            <dl className="grid grid-cols-3 gap-2 text-center" data-testid="stats">
              <Stat label="Return / yr" value={pct(chosen.ret)} />
              <Stat label={result.riskLabel} value={pct(chosen.risk, 2)} />
              <Stat label={result.measure === "variance" ? "Sharpe" : "Return / risk"} value={ratio(chosen.ratio)} />
            </dl>
            <WeightsChart r={result} stale={stale} />
            <p className="text-xs text-muted">
              Prices snapshot as of {result.meta.asOf} ({result.meta.days} daily returns from {result.meta.from}). Risk-free rate {result.meta.riskFree}%.
              {live && ` Solved in ${result.meta.ms} ms (${result.meta.solver}).`}
            </p>
          </section>
        </div>
      ) : (
        <p className="py-16 text-center text-muted" data-testid="empty">{valid ? "Solving the frontier..." : selectionHint(selected)}</p>
      )}

      <footer className="mt-8 border-t border-rule pt-3 text-xs text-muted">
        <p className="mx-auto max-w-[1180px]">
          Not investment advice. Prices are a bundled snapshot, not live quotes. Solved live with cvxpy (the solver stack Riskfolio-Lib is built on) and checked offline against{" "}
          <a className="underline" href="https://github.com/dcajasn/Riskfolio-Lib">Riskfolio-Lib</a> (BSD-3-Clause, Dany Cajas); the full library is 605 MB, too big for a Vercel function.
        </p>
      </footer>
    </main>
  );
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <h2 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted">{label}</h2>
      <div className="flex" role="group" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onChange(o.id)}
            className={`flex-1 border px-2 py-1.5 text-[13px] font-medium ${value === o.id ? "border-ink bg-ink text-sheet" : "border-rule bg-sheet hover:border-ink"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-desk px-1 py-2">
      <dt className="text-[11px] uppercase tracking-wide text-muted">{label}</dt>
      <dd className="figures text-lg font-semibold">{value}</dd>
    </div>
  );
}

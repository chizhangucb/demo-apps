"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { periodLabel } from "@/lib/format";
import type { Lens, LensError } from "@/lib/types";
import { StatementTable } from "./statement-table";
import { TrendChart } from "./trend-chart";

const QUICK = ["AAPL", "MSFT", "NVDA", "KO", "JPM"];
const TABS = [
  { key: "income", title: "Income statement" },
  { key: "balance", title: "Balance sheet" },
  { key: "cashflow", title: "Cash flow" },
] as const;

type State = { lens: Lens; loading: boolean; error: string | null; ms: number | null };

export function LensApp({ initial }: { initial: Lens }) {
  const [input, setInput] = useState("AAPL");
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("income");
  const [state, setState] = useState<State>({ lens: initial, loading: true, error: null, ms: null });
  const seq = useRef(0);

  const load = useCallback(async (raw: string) => {
    const mine = ++seq.current;
    const t0 = performance.now();
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await fetch(`/api/filing?ticker=${encodeURIComponent(raw)}`);
      const body = (await res.json()) as Lens | LensError;
      if (mine !== seq.current) return;
      const ms = Math.round(performance.now() - t0);
      if (!body.ok) setState((s) => ({ ...s, loading: false, error: body.message, ms }));
      else setState({ lens: body, loading: false, error: null, ms });
    } catch {
      if (mine === seq.current) setState((s) => ({ ...s, loading: false, error: "Could not reach the lookup service. Try again.", ms: null }));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load the default ticker once on mount
    void load("AAPL");
  }, [load]);

  const { lens, loading, error, ms } = state;
  const live = lens.source === "live";

  return (
    <main className="mx-auto max-w-[1080px] px-5 pb-20 pt-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-3">
        <div>
          <p className="figures text-xs uppercase tracking-[0.2em] text-muted">edgartools demo</p>
          <h1 className="text-4xl font-semibold leading-none tracking-tight">Filing Lens</h1>
        </div>
        <p className="max-w-md text-right text-sm text-muted">
          Type a US ticker. A Python function reads the company&apos;s latest 10-K from SEC EDGAR with edgartools.
        </p>
      </header>

      <form
        className="mt-5 flex flex-wrap items-center gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void load(input);
        }}
      >
        <label htmlFor="ticker" className="sr-only">
          US ticker
        </label>
        <input
          id="ticker"
          value={input}
          onChange={(e) => setInput(e.target.value.toUpperCase())}
          maxLength={10}
          autoComplete="off"
          spellCheck={false}
          placeholder="AAPL"
          className="figures w-40 border-2 border-ink bg-sheet px-3 py-2 text-xl tracking-widest"
        />
        <button type="submit" disabled={loading} className="border-2 border-ink bg-ink px-5 py-2 text-lg text-sheet disabled:opacity-60">
          {loading ? "Reading filing..." : "Read the 10-K"}
        </button>
        <span className="flex flex-wrap gap-2 text-sm">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => {
                setInput(q);
                void load(q);
              }}
              className="figures border border-rule bg-sheet px-2.5 py-1 hover:border-ink"
            >
              {q}
            </button>
          ))}
        </span>
      </form>

      {error && (
        <p role="alert" className="mt-4 border-l-4 border-oxblood bg-oxblood-soft px-4 py-3 text-oxblood">
          {error}
        </p>
      )}

      <section aria-live="polite" className={`mt-5 ${loading ? "opacity-70" : ""}`}>
        <div className="grid gap-5 border-2 border-ink bg-sheet p-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="flex flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`figures px-2 py-0.5 text-xs font-semibold tracking-wider ${live ? "bg-ledger text-sheet" : "bg-oxblood text-sheet"}`}>
                  {live ? "LIVE" : "SAMPLE"}
                </span>
                {live && (
                  <span className="figures text-xs text-muted">{lens.cached ? "cached" : "fresh from SEC"}{ms !== null ? `, ${ms >= 1000 ? (ms / 1000).toFixed(1) + " s" : ms + " ms"}` : ""}</span>
                )}
              </div>
              {!live && (
                <p className="mt-2 text-sm text-oxblood">
                  {lens.fallback_reason
                    ? "SEC or the parser failed, so this is the bundled AAPL result."
                    : "Bundled AAPL result shown while the live lookup runs."}
                </p>
              )}
              <h2 className="mt-3 text-3xl font-semibold leading-tight">{lens.company}</h2>
              <p className="figures mt-1 text-sm text-muted">
                {lens.ticker} · CIK {lens.cik} · {lens.filing.form} · year ended {periodLabel(lens.filing.period_of_report)}
              </p>
              <p className="figures mt-1 text-sm text-muted">
                filed {periodLabel(lens.filing.filing_date)} · accession {lens.filing.accession}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href={lens.filing.document_url}
                target="_blank"
                rel="noopener noreferrer"
                className="border-2 border-ledger bg-ledger px-4 py-2 text-sheet hover:bg-transparent hover:text-ledger"
              >
                Open this filing on sec.gov
              </a>
              {lens.filing.index_url && (
                <a href={lens.filing.index_url} target="_blank" rel="noopener noreferrer" className="border-2 border-ink px-4 py-2 hover:bg-ink hover:text-sheet">
                  Filing index
                </a>
              )}
            </div>
          </div>
          <div>
            <h3 className="mb-1 text-sm font-semibold uppercase tracking-widest text-muted">Revenue and net income, 5 fiscal years</h3>
            {lens.trend ? <TrendChart trend={lens.trend} /> : <p className="py-10 text-muted">{lens.trend_note ?? "No trend available for this company."}</p>}
          </div>
        </div>

        <div className="mt-7">
          <div role="tablist" aria-label="Statements" className="flex gap-1 border-b-2 border-ink">
            {TABS.map((t) => (
              <button
                key={t.key}
                role="tab"
                id={`tab-${t.key}`}
                aria-selected={tab === t.key}
                aria-controls={`panel-${t.key}`}
                onClick={() => setTab(t.key)}
                className={`px-4 py-2 text-lg ${tab === t.key ? "bg-ink text-sheet" : "hover:bg-ledger-soft"}`}
              >
                {t.title}
              </button>
            ))}
          </div>
          {TABS.map((t) => (
            <div key={t.key} role="tabpanel" id={`panel-${t.key}`} aria-labelledby={`tab-${t.key}`} hidden={tab !== t.key} className="bg-sheet px-4 pb-4 pt-2">
              <StatementTable statement={lens.statements[t.key]} title={t.title} />
            </div>
          ))}
        </div>
      </section>

      <footer className="mt-10 border-t border-rule pt-4 text-sm text-muted">
        <p>
          Not investment advice. Figures come from the company&apos;s own SEC filing, parsed by{" "}
          <a className="underline" href="https://github.com/dgunning/edgartools">
            edgartools
          </a>{" "}
          (MIT, Dwight Gunning); parsing can be wrong, so check the filing. Results are cached for 6 hours per ticker to stay inside SEC&apos;s 10 requests per second limit.
          {live && lens.fetched_at ? ` Fetched ${lens.fetched_at}.` : ""}
        </p>
      </footer>
    </main>
  );
}

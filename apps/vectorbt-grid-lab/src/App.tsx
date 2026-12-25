import { useMemo, useState } from "react";
import { Heatmap, type Pick } from "@/components/Heatmap";
import { EquityChart } from "@/components/EquityChart";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { PRICES, TICKERS } from "@/lib/data";
import { sweep, pairKey } from "@/lib/sweep";
import { backtestPair, buyAndHold, type MaType, type Side } from "@/lib/backtest";
import { METRICS, color, fmtMetric, metricValue, scaleMax, type Metric } from "@/lib/colors";

const pct = (v: number) => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1)}%`;

function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[]; label: string }) {
  return (
    <div>
      <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <ToggleGroup value={[value]} onValueChange={(v) => v[0] && onChange(v[0] as T)} variant="outline" spacing={0} aria-label={label}>
        {options.map((o) => (
          <ToggleGroupItem key={o.id} value={o.id} className="px-3 aria-pressed:bg-primary aria-pressed:text-primary-foreground">
            {o.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

export default function App() {
  const [ticker, setTicker] = useState("SPY");
  const [type, setType] = useState<MaType>("sma");
  const [side, setSide] = useState<Side>("long");
  const [fee, setFee] = useState(5);
  const [metric, setMetric] = useState<Metric>("return");
  const [selected, setSelected] = useState<Pick>({ fast: 20, slow: 50 });
  const [hover, setHover] = useState<Pick | null>(null);

  const series = PRICES.tickers[ticker];
  const result = useMemo(() => sweep(series.close, type, side, fee), [series, type, side, fee]);
  const maxAbs = useMemo(() => scaleMax(result.cells, metric, result.buyHold), [result, metric]);
  const best = useMemo(() => {
    let b = result.cells[0];
    for (const c of result.cells) if (metricValue(c, metric, result.buyHold) > metricValue(b, metric, result.buyHold)) b = c;
    return { fast: b.fast, slow: b.slow };
  }, [result, metric]);
  const detail = useMemo(() => backtestPair(series.close, selected.fast, selected.slow, type, side, fee), [series, selected, type, side, fee]);
  const hold = useMemo(() => buyAndHold(series.close), [series]);
  const cell = result.byKey.get(pairKey(selected.fast, selected.slow))!;
  const hc = hover ? result.byKey.get(pairKey(hover.fast, hover.slow)) : undefined;
  const info = hc ?? cell;
  const nCells = result.cells.length;
  const bhBest = result.cells.filter((c) => c.totalReturn > result.buyHold.totalReturn).length;

  return (
    <div className="mx-auto max-w-[1280px] px-5 py-6">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Grid Lab</h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            Every fast and slow moving average pair, backtested at once in your browser. Click a cell to see its equity curve against buy and hold.
          </p>
        </div>
        <div className="num text-xs text-muted-foreground" data-testid="badge">
          <span className="rounded-sm bg-primary px-1.5 py-0.5 text-primary-foreground">LIVE SWEEP</span>{" "}
          <span className="rounded-sm border border-border px-1.5 py-0.5">SNAPSHOT PRICES to {PRICES.asOf}</span>
        </div>
      </header>

      <section className="mb-5 flex flex-wrap items-end gap-x-6 gap-y-3" aria-label="Controls">
        <Seg label="Ticker" value={ticker} onChange={setTicker} options={TICKERS.map((t) => ({ id: t, label: t }))} />
        <Seg label="Average" value={type} onChange={setType} options={[{ id: "sma", label: "SMA" }, { id: "ema", label: "EMA" }]} />
        <Seg label="Side" value={side} onChange={setSide} options={[{ id: "long", label: "Long only" }, { id: "longshort", label: "Long / short" }]} />
        <div className="w-40">
          <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">
            Fee <span className="num normal-case text-foreground">{fee} bps</span> per trade
          </div>
          <Slider min={0} max={50} step={1} value={[fee]} onValueChange={(v) => setFee(Array.isArray(v) ? v[0] : v)} aria-label="Fee in basis points" />
        </div>
        <Seg label="Colour by" value={metric} onChange={setMetric} options={METRICS.map((m) => ({ id: m.id, label: m.label }))} />
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <section aria-label="Heatmap">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="num" data-testid="readout">
              fast {info.fast} / slow {info.slow}:{" "}
              <b>{fmtMetric(metricValue(info, metric, result.buyHold), metric)}</b>
            </div>
            <div className="flex items-center gap-2">
              <span className="num text-xs text-muted-foreground" data-testid="sweep-ms">
                {nCells.toLocaleString()} pairs in {result.ms.toFixed(0)} ms
              </span>
              <Button size="sm" variant="outline" onClick={() => setSelected(best)} data-testid="best-btn">
                Best pair: {best.fast}/{best.slow}
              </Button>
            </div>
          </div>
          <div className="flex gap-1">
            <div className="flex w-3 items-center justify-center">
              <span className="-rotate-90 whitespace-nowrap text-[10px] text-muted-foreground">slow window</span>
            </div>
            <div className="min-w-0 flex-1">
              <Heatmap result={result} metric={metric} maxAbs={maxAbs} selected={selected} best={best} hover={hover} onSelect={setSelected} onHover={setHover} />
            </div>
          </div>
          <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
            <span className="num">{fmtMetric(-maxAbs, metric)}</span>
            <div className="h-2 flex-1 rounded-sm" style={{ background: `linear-gradient(90deg, ${color(-maxAbs, maxAbs)}, ${color(0, maxAbs)}, ${color(maxAbs, maxAbs)})` }} />
            <span className="num">{fmtMetric(maxAbs, metric)}</span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Dark outline: best cell. Teal outline: selected. Blank corner: slow must be above fast.
          </p>
        </section>

        <section aria-label="Selected pair">
          <h2 className="mb-1 text-sm font-medium">
            {ticker} {type.toUpperCase()} {selected.fast}/{selected.slow}, {side === "long" ? "long only" : "long / short"}
          </h2>
          <EquityChart dates={series.dates} strategy={detail.equity!} hold={hold.equity} position={detail.position!} />
          <div className="mt-1 flex gap-4 text-xs text-muted-foreground">
            <span><i className="mr-1 inline-block h-0.5 w-4 bg-primary align-middle" />strategy</span>
            <span><i className="mr-1 inline-block h-0.5 w-4 bg-[#8a94a3] align-middle" />buy and hold</span>
            <span>shading: in the market</span>
          </div>
          <dl className="num mt-4 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4" data-testid="stats">
            <div><dt className="text-[11px] uppercase text-muted-foreground">Return</dt><dd data-testid="stat-return">{pct(detail.totalReturn)}</dd></div>
            <div><dt className="text-[11px] uppercase text-muted-foreground">Sharpe</dt><dd>{detail.sharpe.toFixed(2)}</dd></div>
            <div><dt className="text-[11px] uppercase text-muted-foreground">Max drawdown</dt><dd>-{(detail.maxDrawdown * 100).toFixed(1)}%</dd></div>
            <div><dt className="text-[11px] uppercase text-muted-foreground">Trades</dt><dd>{detail.trades}</dd></div>
            <div><dt className="text-[11px] uppercase text-muted-foreground">Buy and hold</dt><dd data-testid="stat-hold">{pct(hold.stats.totalReturn)}</dd></div>
            <div><dt className="text-[11px] uppercase text-muted-foreground">Hold Sharpe</dt><dd>{hold.stats.sharpe.toFixed(2)}</dd></div>
            <div><dt className="text-[11px] uppercase text-muted-foreground">Hold drawdown</dt><dd>-{(hold.stats.maxDrawdown * 100).toFixed(1)}%</dd></div>
            <div><dt className="text-[11px] uppercase text-muted-foreground">Vs hold</dt><dd>{((detail.totalReturn - hold.stats.totalReturn) * 100).toFixed(1)} pp</dd></div>
          </dl>
          <p className="mt-4 text-sm" data-testid="verdict">
            {bhBest} of {nCells.toLocaleString()} pairs ({((bhBest / nCells) * 100).toFixed(0)}%) beat buy and hold here.
          </p>
        </section>
      </div>

      <footer className="mt-8 space-y-1 border-t border-border pt-4 text-xs text-muted-foreground">
        <p>
          Model: hold while the fast average is above the slow one (long / short flips short below). The signal at a close trades on the next bar, so there is no look ahead. Fee is charged on every position change. Sharpe uses daily returns, 252 days, zero risk-free rate.
        </p>
        <p>
          In-sample: the best cell is the best on the same data it was picked from, so it says little about the future. Prices are a fixed snapshot of daily adjusted closes (Yahoo Finance), not live. Not investment advice.
        </p>
        <p>
          Idea from <a className="underline" href="https://github.com/polakowo/vectorbt">vectorbt</a> by Oleg Polakow and contributors (Apache 2.0 with Commons Clause). This is a fresh TypeScript recreation; no vectorbt code is used.
        </p>
      </footer>
    </div>
  );
}

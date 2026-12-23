"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type Time,
} from "lightweight-charts";
import { sma } from "@/lib/indicators";
import { paperPnl } from "@/lib/pnl";
import { QUICK_PICKS } from "@/lib/samples";
import type { Bar, BarsResponse, Marker } from "@/lib/types";

type Kind = "candles" | "line" | "area";
const SPEEDS = [0.5, 1, 2, 5, 20];
const UP = "#3ddc97";
const DOWN = "#ff5d6c";
const AMBER = "#ffb000";
const START_BACK = 120;

const fmt = (n: number | undefined) => (n === undefined ? "-" : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const fmtVol = (n: number | undefined) => (n === undefined ? "-" : n.toLocaleString("en-US"));

export function ReplayApp() {
  const [ticker, setTicker] = useState("AAPL");
  const [input, setInput] = useState("AAPL");
  const [data, setData] = useState<BarsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState(0); // number of revealed bars
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [kind, setKind] = useState<Kind>("candles");
  const [showSma, setShowSma] = useState(true);
  const [period, setPeriod] = useState(20);
  const [showVol, setShowVol] = useState(true);
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [hover, setHover] = useState<string | null>(null);

  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const priceSeries = useRef<ISeriesApi<"Candlestick" | "Line" | "Area"> | null>(null);
  const markerPlugin = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const smaSeries = useRef<ISeriesApi<"Line"> | null>(null);
  const volSeries = useRef<ISeriesApi<"Histogram"> | null>(null);
  const [ready, setReady] = useState(0); // bumps when price series is recreated

  const bars: Bar[] = useMemo(() => data?.bars ?? [], [data]);
  const revealed = useMemo(() => bars.slice(0, cursor), [bars, cursor]);
  const byTime = useMemo(() => new Map(revealed.map((b, i) => [b.time, i])), [revealed]);
  const smaValues = useMemo(() => sma(revealed.map((b) => b.close), period), [revealed, period]);

  // load data
  const load = useCallback(async (t: string, force?: boolean) => {
    setLoading(true);
    setError(null);
    setPlaying(false);
    try {
      const res = await fetch(`/api/bars?ticker=${encodeURIComponent(t)}${force ? "&force=sample" : ""}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Request failed");
      const d = body as BarsResponse;
      setData(d);
      setTicker(d.ticker);
      setInput(d.ticker);
      setCursor(Math.max(40, d.bars.length - START_BACK));
      setMarkers([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const id = setTimeout(() => load("AAPL"), 0);
    return () => clearTimeout(id);
  }, [load]);

  // create chart once
  useEffect(() => {
    if (!host.current) return;
    const c = createChart(host.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: "#0f1114" }, textColor: "#9aa3ad", fontFamily: "var(--font-geist-mono), monospace", panes: { separatorColor: "#2a2f36" } },
      grid: { vertLines: { color: "#1a1e23" }, horzLines: { color: "#1a1e23" } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: "#2a2f36" },
      timeScale: { borderColor: "#2a2f36", rightOffset: 4 },
    });
    chart.current = c;
    return () => {
      c.remove();
      chart.current = null;
    };
  }, []);

  // price series by kind
  useEffect(() => {
    const c = chart.current;
    if (!c) return;
    let s: ISeriesApi<"Candlestick" | "Line" | "Area">;
    if (kind === "candles") s = c.addSeries(CandlestickSeries, { upColor: UP, downColor: DOWN, wickUpColor: UP, wickDownColor: DOWN, borderVisible: false });
    else if (kind === "line") s = c.addSeries(LineSeries, { color: AMBER, lineWidth: 2 });
    else s = c.addSeries(AreaSeries, { lineColor: AMBER, topColor: "rgba(255,176,0,0.35)", bottomColor: "rgba(255,176,0,0)", lineWidth: 2 });
    priceSeries.current = s;
    markerPlugin.current = createSeriesMarkers(s, []);
    setReady((n) => n + 1);
    return () => {
      markerPlugin.current?.detach();
      markerPlugin.current = null;
      c.removeSeries(s);
      priceSeries.current = null;
    };
  }, [kind]);

  // sma + volume series
  useEffect(() => {
    const c = chart.current;
    if (!c) return;
    if (showSma) smaSeries.current = c.addSeries(LineSeries, { color: "#6ab0ff", lineWidth: 2, priceLineVisible: false, lastValueVisible: false });
    return () => {
      if (smaSeries.current) c.removeSeries(smaSeries.current);
      smaSeries.current = null;
    };
  }, [showSma]);
  useEffect(() => {
    const c = chart.current;
    if (!c) return;
    if (showVol) {
      volSeries.current = c.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceLineVisible: false }, 1);
      c.panes()[1]?.setHeight(110);
    }
    return () => {
      if (volSeries.current) c.removeSeries(volSeries.current);
      volSeries.current = null;
    };
  }, [showVol]);

  // push data
  useEffect(() => {
    const s = priceSeries.current;
    if (!s) return;
    if (kind === "candles") s.setData(revealed.map((b) => ({ time: b.time as Time, open: b.open, high: b.high, low: b.low, close: b.close })) as never);
    else s.setData(revealed.map((b) => ({ time: b.time as Time, value: b.close })) as never);
    smaSeries.current?.setData(
      revealed.flatMap((b, i) => (smaValues[i] === null ? [] : [{ time: b.time as Time, value: smaValues[i] as number }])),
    );
    volSeries.current?.setData(revealed.map((b) => ({ time: b.time as Time, value: b.volume, color: b.close >= b.open ? "rgba(61,220,151,0.5)" : "rgba(255,93,108,0.5)" })));
    chart.current?.timeScale().setVisibleLogicalRange({ from: Math.max(0, revealed.length - 90), to: revealed.length + 4 });
  }, [revealed, smaValues, kind, ready, showSma, showVol]);

  // markers
  useEffect(() => {
    const m: SeriesMarker<Time>[] = markers.map((x) => ({
      time: x.time as Time,
      position: x.side === "buy" ? "belowBar" : "aboveBar",
      shape: x.side === "buy" ? "arrowUp" : "arrowDown",
      color: x.side === "buy" ? UP : DOWN,
      text: x.side === "buy" ? "B" : "S",
    }));
    markerPlugin.current?.setMarkers(m);
  }, [markers, ready]);

  // crosshair readout
  useEffect(() => {
    const c = chart.current;
    if (!c) return;
    const h = (p: { time?: Time }) => setHover(typeof p.time === "string" ? p.time : null);
    c.subscribeCrosshairMove(h);
    return () => c.unsubscribeCrosshairMove(h);
  }, []);

  // play loop
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setCursor((n) => {
        if (n >= bars.length) {
          setPlaying(false);
          return n;
        }
        return n + 1;
      });
    }, Math.max(16, 1000 / (4 * speed)));
    return () => clearInterval(id);
  }, [playing, speed, bars.length]);

  const startAt = Math.max(40, bars.length - START_BACK);
  const last = revealed[revealed.length - 1];
  const idx = hover !== null && byTime.has(hover) ? (byTime.get(hover) as number) : revealed.length - 1;
  const rb = revealed[idx];
  const rs = smaValues[idx];
  const pnl = last ? paperPnl(markers, last.close) : { pnl: 0, position: 0 };
  const done = bars.length > 0 && cursor >= bars.length;

  const mark = (side: "buy" | "sell") => {
    if (!last) return;
    setMarkers((m) => [...m, { side, time: last.time, price: last.close }]);
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-[1400px] flex-col gap-3 p-3 text-sm md:p-5">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#2a2f36] pb-3">
        <div>
          <h1 className="font-mono text-lg font-semibold tracking-tight text-[#ffb000]">REPLAY DESK</h1>
          <p className="max-w-xl text-xs text-[#9aa3ad]">
            Real daily candles, revealed one bar at a time on TradingView Lightweight Charts. Drop buy and sell markers as if you were there. Markers only: no trading, not advice.
          </p>
        </div>
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            load(input.trim().toUpperCase());
          }}
        >
          <input
            aria-label="Ticker"
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase())}
            className="w-24 rounded border border-[#2a2f36] bg-[#15181c] px-2 py-1 font-mono uppercase outline-none focus:border-[#ffb000]"
          />
          <button className="rounded bg-[#ffb000] px-3 py-1 font-semibold text-black" type="submit">Load</button>
          {QUICK_PICKS.map((t) => (
            <button key={t} type="button" onClick={() => load(t)} className={`rounded border px-2 py-1 font-mono text-xs ${t === ticker ? "border-[#ffb000] text-[#ffb000]" : "border-[#2a2f36] text-[#9aa3ad] hover:text-white"}`}>
              {t}
            </button>
          ))}
        </form>
      </header>

      {error && <p role="alert" className="rounded border border-[#ff5d6c] bg-[#2a1517] p-2 text-[#ff9aa4]">{error}</p>}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs">
        {data && (
          <span data-testid="badge" className={`rounded px-2 py-0.5 font-semibold ${data.source === "live" ? "bg-[#12372a] text-[#3ddc97]" : "bg-[#3a2c00] text-[#ffb000]"}`}>
            {data.source === "live" ? "LIVE" : "SAMPLE"}
          </span>
        )}
        <span className="text-[#9aa3ad]">
          {ticker} {data ? `· data to ${bars[bars.length - 1]?.time} · fetched ${new Date(data.fetchedAt).toLocaleString()}` : loading ? "loading..." : ""}
          {data?.note ? ` · ${data.note}` : ""}
        </span>
        <span data-testid="cursor" className="text-white">bar {cursor} / {bars.length}{last ? ` · ${last.time}` : ""}</span>
      </div>

      <div className="grid flex-1 gap-3 lg:grid-cols-[1fr_280px]">
        <section className="flex h-[calc(100vh-170px)] min-h-[560px] flex-col rounded border border-[#2a2f36] bg-[#0f1114]">
          <div data-testid="readout" className="flex flex-wrap gap-x-4 gap-y-1 border-b border-[#2a2f36] px-3 py-2 font-mono text-xs tabular-nums">
            <span className="text-[#9aa3ad]">{rb?.time ?? "-"}</span>
            <span>O {fmt(rb?.open)}</span>
            <span>H {fmt(rb?.high)}</span>
            <span>L {fmt(rb?.low)}</span>
            <span>C {fmt(rb?.close)}</span>
            <span>V {fmtVol(rb?.volume)}</span>
            {showSma && <span className="text-[#6ab0ff]">SMA{period} {rs == null ? "-" : fmt(rs)}</span>}
          </div>
          <div ref={host} className="min-h-[420px] flex-1" />
        </section>

        <aside className="flex flex-col gap-4 rounded border border-[#2a2f36] bg-[#15181c] p-3">
          <div>
            <h2 className="mb-1 font-mono text-xs uppercase text-[#9aa3ad]">Replay</h2>
            <div className="flex flex-wrap gap-1">
              <button onClick={() => (done ? setCursor(startAt) : null) || setPlaying((p) => !p)} className="rounded bg-[#ffb000] px-3 py-1 font-semibold text-black">{playing ? "Pause" : done ? "Replay" : "Play"}</button>
              <button onClick={() => { setPlaying(false); setCursor((n) => Math.min(bars.length, n + 1)); }} className="rounded border border-[#2a2f36] px-2 py-1">Step</button>
              <button onClick={() => { setPlaying(false); setCursor(startAt); }} className="rounded border border-[#2a2f36] px-2 py-1">Reset</button>
            </div>
            <div className="mt-2 flex gap-1" role="group" aria-label="Speed">
              {SPEEDS.map((s) => (
                <button key={s} onClick={() => setSpeed(s)} className={`rounded border px-2 py-0.5 font-mono text-xs ${s === speed ? "border-[#ffb000] text-[#ffb000]" : "border-[#2a2f36] text-[#9aa3ad]"}`}>{s}x</button>
              ))}
            </div>
            <input aria-label="Scrubber" type="range" min={20} max={Math.max(21, bars.length)} value={cursor} onChange={(e) => { setPlaying(false); setCursor(Number(e.target.value)); }} className="mt-2 w-full accent-[#ffb000]" />
          </div>

          <div>
            <h2 className="mb-1 font-mono text-xs uppercase text-[#9aa3ad]">Series</h2>
            <div className="flex gap-1" role="group" aria-label="Series type">
              {(["candles", "line", "area"] as Kind[]).map((k) => (
                <button key={k} onClick={() => setKind(k)} className={`rounded border px-2 py-1 capitalize ${k === kind ? "border-[#ffb000] text-[#ffb000]" : "border-[#2a2f36] text-[#9aa3ad]"}`}>{k}</button>
              ))}
            </div>
            <label className="mt-2 flex items-center gap-2"><input type="checkbox" checked={showSma} onChange={(e) => setShowSma(e.target.checked)} /> SMA
              <input aria-label="SMA period" type="number" min={2} max={200} value={period} onChange={(e) => setPeriod(Math.min(200, Math.max(2, Number(e.target.value) || 20)))} className="w-16 rounded border border-[#2a2f36] bg-[#0f1114] px-1 font-mono" />
            </label>
            <label className="mt-1 flex items-center gap-2"><input type="checkbox" checked={showVol} onChange={(e) => setShowVol(e.target.checked)} /> Volume pane</label>
          </div>

          <div>
            <h2 className="mb-1 font-mono text-xs uppercase text-[#9aa3ad]">What would you have done?</h2>
            <div className="flex gap-1">
              <button onClick={() => mark("buy")} className="flex-1 rounded bg-[#12372a] py-1 font-semibold text-[#3ddc97]">Buy here</button>
              <button onClick={() => mark("sell")} className="flex-1 rounded bg-[#3a1a1e] py-1 font-semibold text-[#ff5d6c]">Sell here</button>
              <button onClick={() => setMarkers((m) => m.slice(0, -1))} className="rounded border border-[#2a2f36] px-2 py-1">Undo</button>
            </div>
            <ul data-testid="markers" className="mt-2 max-h-32 overflow-auto font-mono text-xs">
              {markers.map((m, i) => (
                <li key={i} className={m.side === "buy" ? "text-[#3ddc97]" : "text-[#ff5d6c]"}>{m.side.toUpperCase()} {m.time} @ {fmt(m.price)}</li>
              ))}
              {markers.length === 0 && <li className="text-[#9aa3ad]">No markers yet.</li>}
            </ul>
            <p data-testid="pnl" className="mt-2 font-mono text-xs">
              Paper result: <span className={pnl.pnl >= 0 ? "text-[#3ddc97]" : "text-[#ff5d6c]"}>{pnl.pnl >= 0 ? "+" : ""}{fmt(pnl.pnl)}</span> per share, net {pnl.position} open, marked at {fmt(last?.close)}.
            </p>
            <p className="mt-1 text-[11px] text-[#9aa3ad]">One unit per marker. Arithmetic on your markers only: not trading, not investment advice.</p>
          </div>

          <button onClick={() => load(ticker, true)} className="text-left text-[11px] text-[#9aa3ad] underline">Use the bundled sample instead</button>
        </aside>
      </div>

      <footer className="text-[11px] text-[#9aa3ad]">
        Daily bars from Yahoo Finance&apos;s public chart endpoint (unofficial, can change), cached for an hour; a bundled sample for six tickers backs it up. Chart by{" "}
        <a className="underline" href="https://github.com/tradingview/lightweight-charts">TradingView Lightweight Charts</a> (Apache-2.0).
      </footer>
    </main>
  );
}

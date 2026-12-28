"use client";

import type { Comparison } from "@/lib/compare";

const W = 960;
const H = 300;
const PAD = { l: 52, r: 16, t: 14, b: 26 };

export function PriceChart({ cmp, day, onDay }: { cmp: Comparison; day: number; onDay: (d: number) => void }) {
  const { withEvent: a, without: b } = cmp;
  const per = a.config.sessionsPerDay;
  const pts = (r: typeof a) => [r.startPrice, ...r.sessionPrices];
  const pa = pts(a);
  const pb = pts(b);
  const all = [...pa, ...pb];
  const lo = Math.floor(Math.min(...all) - 1);
  const hi = Math.ceil(Math.max(...all) + 1);
  const n = pa.length - 1;
  const x = (i: number) => PAD.l + (i / n) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const line = (p: number[]) => p.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4);
  const dayW = (W - PAD.l - PAD.r) / a.config.days;
  const eventX = a.config.event !== "none" ? x((a.config.eventDay - 1) * per) : null;
  const selX = PAD.l + (day - 1) * dayW;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Price of the stock with the event and without it, by trading session">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="#262e3b" strokeWidth={1} />
          <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="#8a94a6" className="num">
            {t.toFixed(0)}
          </text>
        </g>
      ))}
      <rect x={selX} y={PAD.t} width={dayW} height={H - PAD.t - PAD.b} fill="rgba(255,178,36,0.07)" />
      {Array.from({ length: a.config.days }, (_, d) =>
        d % 5 === 0 || d === a.config.days - 1 ? (
          <text key={d} x={PAD.l + (d + 0.5) * dayW} y={H - 8} textAnchor="middle" fontSize={11} fill="#8a94a6" className="num">
            d{d + 1}
          </text>
        ) : null,
      )}
      {eventX !== null && (
        <g>
          <line x1={eventX} x2={eventX} y1={PAD.t} y2={H - PAD.b} stroke="#ff6b5e" strokeDasharray="4 4" />
          <text x={eventX + 6} y={PAD.t + 10} fontSize={11} fill="#ff6b5e">
            news, day {a.config.eventDay}
          </text>
        </g>
      )}
      <path d={line(pb)} fill="none" stroke="#5ad1c9" strokeWidth={2} strokeDasharray="6 4" />
      <path d={line(pa)} fill="none" stroke="#ffb224" strokeWidth={2.5} />
      {Array.from({ length: a.config.days }, (_, d) => (
        <rect
          key={d}
          x={PAD.l + d * dayW}
          y={PAD.t}
          width={dayW}
          height={H - PAD.t - PAD.b}
          fill="transparent"
          className="cursor-pointer"
          onClick={() => onDay(d + 1)}
        >
          <title>{`Day ${d + 1}: ${a.days[d]?.close.toFixed(2)} with the event, ${b.days[d]?.close.toFixed(2)} without`}</title>
        </rect>
      ))}
    </svg>
  );
}

export function VolumeBars({ cmp }: { cmp: Comparison }) {
  const days = cmp.withEvent.days.length;
  const max = Math.max(1, ...cmp.withEvent.days.map((d) => d.volume), ...cmp.without.days.map((d) => d.volume));
  return (
    <svg viewBox={`0 0 ${days * 14} 40`} className="w-full" role="img" aria-label="Shares traded per day, with the event (amber) and without (teal)">
      {cmp.withEvent.days.map((d, i) => (
        <g key={d.day}>
          <rect x={i * 14 + 1} y={40 - (d.volume / max) * 38} width={5} height={(d.volume / max) * 38} fill="#ffb224" />
          <rect x={i * 14 + 7} y={40 - ((cmp.without.days[i]?.volume ?? 0) / max) * 38} width={5} height={((cmp.without.days[i]?.volume ?? 0) / max) * 38} fill="#5ad1c9" />
        </g>
      ))}
    </svg>
  );
}

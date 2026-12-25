interface Props {
  dates: string[];
  strategy: Float64Array;
  hold: Float64Array;
  position: Int8Array;
}

const W = 640;
const H = 300;
const PL = 44;
const PR = 10;
const PT = 10;
const PB = 24;

export function EquityChart({ dates, strategy, hold, position }: Props) {
  const n = dates.length;
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < n; i++) {
    lo = Math.min(lo, strategy[i], hold[i]);
    hi = Math.max(hi, strategy[i], hold[i]);
  }
  lo = Math.min(lo, 1);
  hi = Math.max(hi, 1);
  const pad = (hi - lo) * 0.05;
  lo -= pad;
  hi += pad;
  const x = (i: number) => PL + (i / (n - 1)) * (W - PL - PR);
  const y = (v: number) => PT + (1 - (v - lo) / (hi - lo)) * (H - PT - PB);
  const path = (s: Float64Array) => {
    let d = "";
    for (let i = 0; i < n; i++) d += `${i ? "L" : "M"}${x(i).toFixed(1)},${y(s[i]).toFixed(1)}`;
    return d;
  };
  // Shaded bands where the strategy holds a position.
  const bands: { from: number; to: number; pos: number }[] = [];
  let start = 0;
  for (let i = 1; i <= n; i++) {
    if (i === n || position[i] !== position[start]) {
      if (position[start] !== 0) bands.push({ from: start, to: i - 1, pos: position[start] });
      start = i;
    }
  }
  const ticks = [lo + pad, 1, hi - pad].map((v) => v);
  const yearTicks: number[] = [];
  let lastYear = "";
  dates.forEach((d, i) => {
    if (d.slice(0, 4) !== lastYear && i > 0) yearTicks.push(i);
    lastYear = d.slice(0, 4);
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Equity curve of the selected pair against buy and hold" data-testid="equity-chart">
      {bands.map((b, k) => (
        <rect key={k} x={x(b.from)} y={PT} width={Math.max(x(b.to) - x(b.from), 1)} height={H - PT - PB} fill={b.pos > 0 ? "#0f766e" : "#b4472f"} opacity={0.09} />
      ))}
      {ticks.map((v, k) => (
        <g key={k}>
          <line x1={PL} x2={W - PR} y1={y(v)} y2={y(v)} stroke="#d9d3c3" strokeDasharray={v === 1 ? "0" : "3 3"} />
          <text x={PL - 6} y={y(v) + 3} textAnchor="end" className="num" fontSize="10" fill="#5b6470">
            {v.toFixed(2)}x
          </text>
        </g>
      ))}
      {yearTicks.map((i) => (
        <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="num" fontSize="10" fill="#5b6470">
          {dates[i].slice(0, 4)}
        </text>
      ))}
      <path d={path(hold)} fill="none" stroke="#8a94a3" strokeWidth="1.6" />
      <path d={path(strategy)} fill="none" stroke="#0f766e" strokeWidth="2" />
    </svg>
  );
}

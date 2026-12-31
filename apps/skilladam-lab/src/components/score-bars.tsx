/** One row per test task: the bar is the score, the tick is last round's score. */
export function ScoreBars({ titles, scores, prev }: { titles: string[]; scores: number[]; prev?: number[] }) {
  return (
    <ul className="space-y-1.5">
      {titles.map((t, i) => {
        const delta = prev ? scores[i] - prev[i] : 0;
        return (
          <li key={t} className="grid grid-cols-[8.5rem_1fr_5.5rem] items-center gap-2 text-sm">
            <span className="truncate text-dim" title={t}>{t}</span>
            <span className="relative h-3 rounded-sm bg-rule/60">
              <span className="absolute inset-y-0 left-0 rounded-sm bg-ink transition-[width] duration-300" style={{ width: `${scores[i] * 100}%` }} />
              {prev && <span className="absolute -inset-y-0.5 w-0.5 bg-pencil" style={{ left: `${prev[i] * 100}%` }} />}
            </span>
            <span className="num whitespace-nowrap text-right">
              {scores[i].toFixed(2)}
              {prev && Math.abs(delta) > 0.001 && <span className={delta > 0 ? "text-green" : "text-pencil"}> {delta > 0 ? "+" : ""}{delta.toFixed(2)}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Total score per round for both loops. */
export function TotalChart({ sa, rw, upTo }: { sa: number[]; rw: number[]; upTo: number }) {
  const w = 300;
  const h = 110;
  const x = (i: number) => 10 + (i * (w - 20)) / Math.max(1, sa.length - 1);
  const y = (v: number) => h - 12 - v * (h - 24);
  const path = (xs: number[]) => xs.slice(0, upTo + 1).map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Total score per round for both loops" className="w-full max-w-sm">
      {[0, 0.5, 1].map((g) => (
        <g key={g}>
          <line x1="10" x2={w - 10} y1={y(g)} y2={y(g)} stroke="var(--color-rule)" strokeDasharray="2 3" />
          <text x="0" y={y(g) + 3} fontSize="8" fill="var(--color-dim)">{g}</text>
        </g>
      ))}
      <path d={path(rw)} fill="none" stroke="var(--color-dim)" strokeWidth="2" strokeDasharray="5 3" />
      <path d={path(sa)} fill="none" stroke="var(--color-pencil)" strokeWidth="2.5" />
      <circle cx={x(upTo)} cy={y(sa[upTo])} r="3.5" fill="var(--color-pencil)" />
      <circle cx={x(upTo)} cy={y(rw[Math.min(upTo, rw.length - 1)])} r="3" fill="var(--color-dim)" />
    </svg>
  );
}

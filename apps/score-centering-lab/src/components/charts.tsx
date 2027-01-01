import type { Point } from "@/core/toy";
import { WORDS } from "@/core/toy";

export const OFF = "#c2410c";
export const ON = "#047857";

export function WordBars({ trainer, start, sampler }: { trainer: number[]; start: number[]; sampler: number[] }) {
  const max = Math.max(...trainer, ...start, ...sampler);
  const width = (v: number) => `${(v / max) * 100}%`;
  return (
    <div>
      <ul className="space-y-1.5">
        {WORDS.map((word, i) => (
          <li key={word} className="grid grid-cols-[5.5rem_1fr_3rem] items-center gap-2 text-xs">
            <span className="font-mono">{word}</span>
            <span className="space-y-0.5">
              <span className="block h-2 rounded-sm bg-slate-800" style={{ width: width(trainer[i]) }} />
              <span className="block h-1 rounded-sm bg-slate-300" style={{ width: width(start[i]) }} />
              <span className="block h-1 rounded-sm bg-sky-500" style={{ width: width(sampler[i]) }} />
            </span>
            <span className="text-right font-mono tabular-nums">{(trainer[i] * 100).toFixed(1)}%</span>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground mt-2 text-xs">
        <span className="text-slate-800">■</span> trainer now <span className="ml-2 text-slate-400">■</span> trainer at start <span className="ml-2 text-sky-500">■</span> sampler (the slightly different copy)
      </p>
    </div>
  );
}

/** Consecutive points with the same switch position share one coloured line. */
function segments(history: Point[]) {
  const out: { fix: boolean; points: Point[] }[] = [];
  for (let i = 1; i < history.length; i++) {
    const last = out[out.length - 1];
    if (last && last.fix === history[i].fix) last.points.push(history[i]);
    else out.push({ fix: history[i].fix, points: [history[i - 1], history[i]] });
  }
  return out;
}

export function DriftChart({ history }: { history: Point[] }) {
  const maxStep = Math.max(100, history[history.length - 1].step);
  const maxMoved = Math.max(0.1, ...history.map((p) => p.moved));
  const x = (s: number) => 36 + (s / maxStep) * 556;
  const y = (m: number) => 170 - (m / maxMoved) * 160;
  return (
    <svg viewBox="0 0 600 200" className="w-full" role="img" aria-label="Share of probability moved away from the start, by training step">
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={36} x2={592} y1={y(f * maxMoved)} y2={y(f * maxMoved)} stroke="#e2e8f0" />
          <text x={32} y={y(f * maxMoved) + 3} textAnchor="end" fontSize={10} fill="#64748b">
            {Math.round(f * maxMoved * 100)}%
          </text>
        </g>
      ))}
      {segments(history).map((s, i) => (
        <polyline key={i} fill="none" stroke={s.fix ? ON : OFF} strokeWidth={2.5} points={s.points.map((p) => `${x(p.step)},${y(p.moved)}`).join(" ")} />
      ))}
      <text x={314} y={192} textAnchor="middle" fontSize={11} fill="#64748b">
        training step (0 to {maxStep})
      </text>
    </svg>
  );
}

export function PathMap({ history }: { history: Point[] }) {
  const reach = Math.max(0.5, ...history.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
  const at = (p: { x: number; y: number }) => `${100 + (p.x / reach) * 90},${100 - (p.y / reach) * 90}`;
  const now = history[history.length - 1];
  const [nx, ny] = at(now).split(",").map(Number);
  return (
    <svg viewBox="0 0 200 200" className="mx-auto w-full max-w-64 rounded-lg border" role="img" aria-label="Path of the model on a map, starting at the centre">
      <line x1={0} x2={200} y1={100} y2={100} stroke="#e2e8f0" />
      <line x1={100} x2={100} y1={0} y2={200} stroke="#e2e8f0" />
      {segments(history).map((s, i) => (
        <polyline key={i} fill="none" stroke={s.fix ? ON : OFF} strokeWidth={2} points={s.points.map(at).join(" ")} />
      ))}
      <circle cx={100} cy={100} r={4} fill="none" stroke="#0f172a" strokeWidth={1.5} />
      <circle cx={nx} cy={ny} r={4} fill="#0f172a" />
    </svg>
  );
}

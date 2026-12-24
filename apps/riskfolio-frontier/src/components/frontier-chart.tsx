import { niceTicks } from "@/lib/format";
import type { Result } from "@/lib/types";

const W = 720;
const H = 430;
const M = { l: 58, r: 28, t: 20, b: 52 };

export function FrontierChart({ r, stale }: { r: Result; stale: boolean }) {
  const chosen = r.chosen === "minrisk" ? r.minRisk : r.maxSharpe;
  const xs = [...r.frontier.map((p) => p.risk), ...r.assets.map((a) => a.risk)];
  const ys = [...r.frontier.map((p) => p.ret), ...r.assets.map((a) => a.ret)];
  const padX = (Math.max(...xs) - Math.min(...xs)) * 0.06;
  const padY = (Math.max(...ys) - Math.min(...ys)) * 0.08;
  const x0 = Math.max(0, Math.min(...xs) - padX);
  const x1 = Math.max(...xs) + padX;
  const y0 = Math.min(...ys) - padY;
  const y1 = Math.max(...ys) + padY;
  const sx = (v: number) => M.l + ((v - x0) / (x1 - x0)) * (W - M.l - M.r);
  const sy = (v: number) => H - M.b - ((v - y0) / (y1 - y0)) * (H - M.t - M.b);
  const path = r.frontier.map((p, i) => `${i ? "L" : "M"}${sx(p.risk).toFixed(1)},${sy(p.ret).toFixed(1)}`).join(" ");
  const chosenLabel = r.chosen === "minrisk" ? "Min risk" : "Max Sharpe";
  const labelRight = sx(chosen.risk) < W * 0.62;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Efficient frontier: ${r.riskLabel} against annual return`} className={`w-full transition-opacity ${stale ? "opacity-40" : ""}`}>
      {niceTicks(x0, x1).map((t) => (
        <g key={`x${t}`}>
          <line x1={sx(t)} x2={sx(t)} y1={M.t} y2={H - M.b} stroke="var(--color-rule)" strokeWidth="1" />
          <text x={sx(t)} y={H - M.b + 18} textAnchor="middle" className="figures" fontSize="11" fill="var(--color-muted)">{t}</text>
        </g>
      ))}
      {niceTicks(y0, y1).map((t) => (
        <g key={`y${t}`}>
          <line x1={M.l} x2={W - M.r} y1={sy(t)} y2={sy(t)} stroke="var(--color-rule)" strokeWidth="1" />
          <text x={M.l - 8} y={sy(t) + 4} textAnchor="end" className="figures" fontSize="11" fill="var(--color-muted)">{t}</text>
        </g>
      ))}
      <text x={(M.l + W - M.r) / 2} y={H - 10} textAnchor="middle" fontSize="12" fill="var(--color-ink)">{r.riskLabel} ({r.riskUnit})</text>
      <text transform={`translate(14 ${(M.t + H - M.b) / 2}) rotate(-90)`} textAnchor="middle" fontSize="12" fill="var(--color-ink)">Annual return (%)</text>

      <path d={path} fill="none" stroke="var(--color-line)" strokeWidth="2.5" strokeLinejoin="round" />
      {r.frontier.map((p, i) => (
        <circle key={i} cx={sx(p.risk)} cy={sy(p.ret)} r="2.5" fill="var(--color-line)" />
      ))}

      {r.assets.map((a) => (
        <g key={a.ticker}>
          <circle cx={sx(a.risk)} cy={sy(a.ret)} r="4.5" fill="var(--color-sheet)" stroke="var(--color-muted)" strokeWidth="1.5" />
          <text x={sx(a.risk) + 8} y={sy(a.ret) + 4} className="figures" fontSize="11" fill="var(--color-muted)">{a.ticker}</text>
        </g>
      ))}

      <g>
        <rect x={sx(r.minRisk.risk) - 4.5} y={sy(r.minRisk.ret) - 4.5} width="9" height="9" transform={`rotate(45 ${sx(r.minRisk.risk)} ${sy(r.minRisk.ret)})`} fill="var(--color-sheet)" stroke="var(--color-calm)" strokeWidth="2" />
        <rect x={sx(r.maxSharpe.risk) - 4.5} y={sy(r.maxSharpe.ret) - 4.5} width="9" height="9" fill="var(--color-sheet)" stroke="var(--color-calm)" strokeWidth="2" />
      </g>

      <circle cx={sx(chosen.risk)} cy={sy(chosen.ret)} r="11" fill="var(--color-pick-soft)" stroke="var(--color-pick)" strokeWidth="3" />
      <circle cx={sx(chosen.risk)} cy={sy(chosen.ret)} r="3.5" fill="var(--color-pick)" />
      <text x={sx(chosen.risk) + (labelRight ? -18 : 18)} y={sy(chosen.ret) - 16} textAnchor={labelRight ? "end" : "start"} fontSize="12.5" fontWeight="600" fill="var(--color-pick)">{chosenLabel}</text>

    </svg>
  );
}

import { formatBillions, formatPercent } from "@/lib/format";
import type { Trend } from "@/lib/types";

const W = 760;
const H = 250;
const PAD = { l: 8, r: 8, t: 20, b: 46 };

export function TrendChart({ trend }: { trend: Trend }) {
  const pts = trend.years;
  const max = Math.max(...pts.map((p) => Math.max(p.revenue ?? 0, p.net_income ?? 0)), 1);
  const min = Math.min(0, ...pts.map((p) => p.net_income ?? 0));
  const plotH = H - PAD.t - PAD.b;
  const y = (v: number) => PAD.t + plotH * (1 - (v - min) / (max - min));
  const zero = y(0);
  const group = (W - PAD.l - PAD.r) / pts.length;
  const bar = Math.min(54, group / 3);

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Revenue and net income, last fiscal years" className="w-full">
        <line x1={PAD.l} x2={W - PAD.r} y1={zero} y2={zero} stroke="var(--color-ink)" strokeWidth="1" />
        {pts.map((p, i) => {
          const cx = PAD.l + group * i + group / 2;
          const rev = p.revenue ?? 0;
          const ni = p.net_income ?? 0;
          return (
            <g key={p.fy}>
              <rect x={cx - bar - 2} y={y(Math.max(rev, 0))} width={bar} height={Math.abs(zero - y(rev))} fill="var(--color-ink)" />
              <rect
                x={cx + 2}
                y={ni >= 0 ? y(ni) : zero}
                width={bar}
                height={Math.abs(zero - y(ni))}
                fill={ni >= 0 ? "var(--color-ledger)" : "var(--color-oxblood)"}
              />
              <text x={cx - bar / 2 - 2} y={y(Math.max(rev, 0)) - 5} textAnchor="middle" className="figures" fontSize="11">
                {formatBillions(p.revenue)}
              </text>
              <text x={cx + bar / 2 + 2} y={(ni >= 0 ? y(ni) : zero + 13) - (ni >= 0 ? 5 : 0)} textAnchor="middle" className="figures" fontSize="11" fill="var(--color-ledger)">
                {formatBillions(p.net_income)}
              </text>
              <text x={cx} y={H - 24} textAnchor="middle" className="figures" fontSize="12" fontWeight="600">
                FY{p.fy}
              </text>
              <text x={cx} y={H - 8} textAnchor="middle" className="figures" fontSize="11" fill="var(--color-muted)">
                margin {formatPercent(p.net_margin)}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted">
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block size-3 bg-ink" /> {trend.revenue_label}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block size-3 bg-ledger" /> {trend.net_income_label}
        </span>
        <span>Source: SEC XBRL company facts, via edgartools</span>
        {pts.length < 5 && <span className="text-oxblood">Only {pts.length} fiscal years available</span>}
      </figcaption>
    </figure>
  );
}

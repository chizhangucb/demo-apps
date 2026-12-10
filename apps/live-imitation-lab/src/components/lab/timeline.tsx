"use client";

import type { EpisodeRec, Segment, Who } from "@/lib/session";
import { WHO_COLOR, WHO_LABEL } from "@/lib/view";

const ORDER: Who[] = ["demo", "policy", "takeover", "reset"];

function axisMax(t: number) {
  return Math.max(60_000, Math.ceil(t / 30_000) * 30_000);
}

export function Timeline({ segments, t }: { segments: Segment[]; t: number }) {
  const max = axisMax(t);
  const totals: Record<Who, number> = { demo: 0, policy: 0, takeover: 0, reset: 0 };
  for (const s of segments) totals[s.who] += s.t1 - s.t0;
  return (
    <div className="space-y-2" data-testid="timeline">
      <div className="relative h-7 w-full overflow-hidden rounded-md bg-muted">
        {segments.map((s, i) => (
          <div
            key={i}
            className="absolute top-0 h-full"
            style={{
              left: `${(s.t0 / max) * 100}%`,
              width: `${Math.max(((s.t1 - s.t0) / max) * 100, 0.15)}%`,
              background: WHO_COLOR[s.who],
            }}
          />
        ))}
        <div
          className="absolute top-0 h-full w-px bg-foreground/60"
          style={{ left: `${(t / max) * 100}%` }}
        />
      </div>
      <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
        <span>0 s</span>
        <span>{Math.round(max / 2000)} s</span>
        <span>{Math.round(max / 1000)} s</span>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {ORDER.map((w) => (
          <span key={w} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: WHO_COLOR[w] }} />
            {WHO_LABEL[w]}
            <span className="text-muted-foreground tabular-nums">{(totals[w] / 1000).toFixed(0)} s</span>
          </span>
        ))}
      </div>
    </div>
  );
}

const WINDOW = 6;

/** Autonomous success rate (policy started, no takeover) over the last 6 policy episodes. */
export function rollingSuccess(episodes: EpisodeRec[]): { t: number; rate: number }[] {
  const pol = episodes.filter((e) => e.start === "policy");
  return pol.map((e, i) => {
    const win = pol.slice(Math.max(0, i - WINDOW + 1), i + 1);
    return { t: e.t1, rate: win.filter((w) => w.success && !w.tookOver).length / win.length };
  });
}

export function SuccessChart({ episodes, t }: { episodes: EpisodeRec[]; t: number }) {
  const W = 1000;
  const H = 230;
  const pad = { l: 40, r: 12, t: 12, b: 42 };
  const max = axisMax(t);
  const x = (ms: number) => pad.l + (ms / max) * (W - pad.l - pad.r);
  const y = (r: number) => pad.t + (1 - r) * (H - pad.t - pad.b);
  const pts = rollingSuccess(episodes);
  const path = pts.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.rate).toFixed(1)}`).join("");
  const firstPolicy = episodes.find((e) => e.start === "policy");
  const ticks = [0, max / 4, max / 2, (3 * max) / 4, max];
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label="Autonomous success rate against wall-clock seconds"
      data-testid="success-chart"
    >
      {[0, 0.5, 1].map((r) => (
        <g key={r}>
          <line x1={pad.l} x2={W - pad.r} y1={y(r)} y2={y(r)} className="stroke-border" />
          <text x={pad.l - 6} y={y(r) + 4} textAnchor="end" className="fill-muted-foreground text-[13px]">
            {r * 100}%
          </text>
        </g>
      ))}
      {ticks.map((tk, i) => (
        <text
          key={tk}
          x={x(tk)}
          y={H - pad.b + 16}
          textAnchor={i === ticks.length - 1 ? "end" : "middle"}
          className="fill-muted-foreground text-[13px] tabular-nums"
        >
          {Math.round(tk / 1000)} s
        </text>
      ))}
      <text x={(W + pad.l) / 2} y={H - 4} textAnchor="middle" className="fill-muted-foreground text-[13px]">
        wall-clock seconds since page load
      </text>
      {firstPolicy && (
        <g>
          <line
            x1={x(firstPolicy.t0)}
            x2={x(firstPolicy.t0)}
            y1={pad.t}
            y2={H - pad.b}
            stroke={WHO_COLOR.policy}
            strokeDasharray="3 4"
          />
          <text x={x(firstPolicy.t0) + 4} y={pad.t + 10} className="text-[12px]" fill={WHO_COLOR.policy}>
            policy starts episodes
          </text>
        </g>
      )}
      {episodes
        .filter((e) => e.start === "policy")
        .map((e) => (
          <circle
            key={e.id}
            cx={x(e.t1)}
            cy={H - pad.b - 4}
            r={3}
            fill={e.success ? (e.tookOver ? WHO_COLOR.takeover : WHO_COLOR.policy) : "#ef4444"}
          />
        ))}
      <path d={path} fill="none" stroke={WHO_COLOR.policy} strokeWidth={2.5} />
      {pts.map((p, i) => (
        <circle key={i} cx={x(p.t)} cy={y(p.rate)} r={2.5} fill={WHO_COLOR.policy} />
      ))}
    </svg>
  );
}

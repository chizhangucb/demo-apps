"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { replay, replaySource, systemLabels, type SystemId } from "@/data/published";

export const SYSTEM_COLOR: Record<SystemId, string> = {
  hbm: "var(--sys-hbm)",
  mflashkv: "var(--sys-mflashkv)",
  dram: "var(--sys-dram)",
  janus: "var(--sys-janus)",
  hicache: "var(--sys-hicache)",
};

export function ReplayHeadline() {
  const r = replay[0].rows;
  const hbm = r.find((x) => x.system === "hbm")!;
  const ssd = r.find((x) => x.system === "mflashkv")!;
  const janus = r.find((x) => x.system === "janus")!;
  return (
    <Card className="h-full">
      <CardHeader>
        <Badge variant="outline" className="w-fit">Published result, not a live run</Badge>
        <CardTitle className="text-lg">768-session MiniMax-M4 replay</CardTitle>
        <CardDescription>Median time per output token (TPOT). Figure 13, p.22.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Stat label="All-HBM" value={hbm.p50} color={SYSTEM_COLOR.hbm} />
          <Stat label="MFlashKV, KV on SSD" value={ssd.p50} color={SYSTEM_COLOR.mflashkv} />
        </div>
        <p className="text-sm text-muted-foreground">
          Same {hbm.p50} ms median with the KV history on a 32-SSD pool instead of GPU memory.
          Throughput {ssd.throughputK}K vs {hbm.throughputK}K tokens/s (99.3%). Reads stall decode only{" "}
          {ssd.readStallPct}% of the time, against {janus.readStallPct}% for Janus on the same SSDs
          ({janus.p50} ms median).
        </p>
        <a href="#replay" className="text-sm font-medium underline underline-offset-4">See all published loads</a>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-lg border p-3" style={{ borderTop: `4px solid ${color}` }}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-mono text-3xl font-semibold tabular-nums">
        {value}
        <span className="ml-1 text-base font-normal text-muted-foreground">ms</span>
      </div>
    </div>
  );
}

export function Replay() {
  const [idx, setIdx] = useState(0);
  const point = replay[idx];
  const tpot = (["p50", "p90", "p99"] as const).map((k) => {
    const row: Record<string, string | number> = { pct: k.toUpperCase() };
    for (const r of point.rows) row[r.system] = r[k];
    return row;
  });

  return (
    <Card id="replay">
      <CardHeader>
        <Badge variant="outline" className="w-fit">Published results, replayed from the paper. Not a live run.</Badge>
        <CardTitle className="text-xl">End-to-end replay by session count</CardTitle>
        <CardDescription>
          429 DeepSWE agent sessions x 10 replicas, closed loop, on MiniMax-M4. Only the loads the paper ran;
          nothing is interpolated. Source: {replaySource}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <Tabs value={String(idx)} onValueChange={(v) => setIdx(Number(v))}>
          <TabsList>
            {replay.map((p, i) => (
              <TabsTrigger key={p.sessions} value={String(i)}>{p.sessions.toLocaleString()} sessions</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <p className="text-sm text-muted-foreground">{point.note}</p>

        <div>
          <h3 className="mb-2 text-sm font-medium">Time per output token (ms, lower is better)</h3>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tpot} margin={{ top: 20, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="pct" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} domain={[0, 70]} />
                <Tooltip cursor={{ fill: "var(--muted)" }} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                <Legend />
                {point.rows.map((r) => (
                  <Bar key={r.system} dataKey={r.system} name={systemLabels[r.system]} fill={SYSTEM_COLOR[r.system]} radius={[3, 3, 0, 0]} isAnimationActive={false}>
                    <LabelList dataKey={r.system} position="top" fontSize={10} fill="var(--muted-foreground)" />
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr className="border-b">
                <th className="py-2 pr-4 font-medium">System</th>
                <th className="py-2 pr-4 font-medium">Throughput (K tok/s)</th>
                <th className="py-2 pr-4 font-medium">Read stall (% of decode)</th>
              </tr>
            </thead>
            <tbody>
              {point.rows.map((r) => {
                const best = Math.max(...point.rows.map((x) => x.throughputK));
                return (
                  <tr key={r.system} className="border-b last:border-0">
                    <td className="py-2 pr-4">
                      <span className="mr-2 inline-block size-2.5 rounded-sm" style={{ background: SYSTEM_COLOR[r.system] }} />
                      {systemLabels[r.system]}
                    </td>
                    <td className="py-2 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="h-2 rounded-full" style={{ width: `${(r.throughputK / 60) * 120}px`, background: SYSTEM_COLOR[r.system] }} />
                        <span className="font-mono tabular-nums">{r.throughputK.toFixed(1)}</span>
                        {r.throughputK === best && <Badge variant="secondary">best</Badge>}
                      </div>
                    </td>
                    <td className="py-2 pr-4 font-mono tabular-nums">{r.readStallPct === null ? "N/A" : r.readStallPct.toFixed(1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted-foreground">N/A: the paper reports no read-stall measurement for All-HBM and HiCache.</p>
        </div>
      </CardContent>
    </Card>
  );
}

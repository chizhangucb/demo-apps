"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { FRESH_LAWS } from "@/lib/data";
import { multiplier } from "@/lib/scaling";
import { fmtMult, fmtTick } from "./format";

export const SERIES_COLOR: Record<string, string> = {
  levjepa: "var(--series-1)",
  chimera: "var(--series-2)",
  chinchilla: "var(--series-3)",
};

const LAWS = FRESH_LAWS.value;
const STEPS = 80; // 1x to 10,000x in 4 decades, 20 steps per decade

function ratioFromStep(step: number) {
  return Math.pow(10, step / 20);
}

const AXIS = { fill: "var(--muted-foreground)", fontSize: 12 };

function MultChart({
  title,
  description,
  exponent,
  ratio,
}: {
  title: string;
  description: string;
  exponent: "a" | "b";
  ratio: number;
}) {
  const data = useMemo(
    () =>
      Array.from({ length: STEPS + 1 }, (_, i) => {
        const c = ratioFromStep(i);
        const row: Record<string, number> = { c };
        for (const law of LAWS) row[law.key] = multiplier(c, law[exponent]);
        return row;
      }),
    [exponent],
  );
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, bottom: 20, left: 4 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="0" vertical={false} />
              <XAxis
                dataKey="c"
                type="number"
                scale="log"
                domain={[1, 10000]}
                ticks={[1, 10, 100, 1000, 10000]}
                tickFormatter={(v) => `${fmtTick(v)}x`}
                tick={AXIS}
                stroke="var(--border)"
                label={{ value: "Compute vs reference", position: "insideBottom", offset: -12, fill: "var(--muted-foreground)", fontSize: 12 }}
              />
              <YAxis
                type="number"
                scale="log"
                domain={[1, 1000]}
                ticks={[1, 10, 100, 1000]}
                allowDataOverflow
                tickFormatter={(v) => `${fmtTick(v)}x`}
                tick={AXIS}
                stroke="var(--border)"
                width={52}
              />
              <Tooltip
                formatter={(v, name) => [fmtMult(Number(v)), LAWS.find((l) => l.key === name)?.name ?? String(name)]}
                labelFormatter={(v) => `Compute ${fmtMult(Number(v))}`}
                contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
              />
              <Legend
                verticalAlign="top"
                height={28}
                formatter={(v) => <span className="text-xs text-foreground">{LAWS.find((l) => l.key === v)?.name}</span>}
              />
              <ReferenceLine x={ratio} stroke="var(--foreground)" strokeOpacity={0.4} strokeDasharray="4 4" />
              {LAWS.map((law) => (
                <Line
                  key={law.key}
                  dataKey={law.key}
                  stroke={SERIES_COLOR[law.key]}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
              {LAWS.map((law) => (
                <ReferenceDot
                  key={`dot-${law.key}`}
                  x={ratio}
                  y={multiplier(ratio, law[exponent])}
                  r={5}
                  fill={SERIES_COLOR[law.key]}
                  stroke="var(--card)"
                  strokeWidth={2}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

function RhoChart({ ratio }: { ratio: number }) {
  const series = useMemo(
    () =>
      LAWS.map((law) => ({
        law,
        data: Array.from({ length: STEPS + 1 }, (_, i) => {
          const c = ratioFromStep(i);
          // On fresh data, data grows as model^rho (paper Eq. 15)
          const m = multiplier(c, law.a);
          return { m, d: Math.pow(m, law.rho) };
        }),
      })),
    [],
  );
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Optimal data vs optimal model size</CardTitle>
        <CardDescription>
          Slope rho. LeVJEPA grows data about as the square root of model size (0.489); Chinchilla grows data faster than
          the model (1.19).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart margin={{ top: 8, right: 16, bottom: 20, left: 4 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="m"
                type="number"
                scale="log"
                domain={[1, 1000]}
                ticks={[1, 10, 100, 1000]}
                allowDataOverflow
                tickFormatter={(v) => `${fmtTick(v)}x`}
                tick={AXIS}
                stroke="var(--border)"
                label={{ value: "Model size multiplier", position: "insideBottom", offset: -12, fill: "var(--muted-foreground)", fontSize: 12 }}
              />
              <YAxis
                dataKey="d"
                type="number"
                scale="log"
                domain={[1, 1000]}
                ticks={[1, 10, 100, 1000]}
                allowDataOverflow
                tickFormatter={(v) => `${fmtTick(v)}x`}
                tick={AXIS}
                stroke="var(--border)"
                width={52}
              />
              <Tooltip
                formatter={(v) => fmtMult(Number(v))}
                labelFormatter={(v) => `Model ${fmtMult(Number(v))}`}
                contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
              />
              <Legend
                verticalAlign="top"
                height={28}
                formatter={(v) => <span className="text-xs text-foreground">{v}</span>}
              />
              {series.map(({ law, data }) => (
                <Line
                  key={law.key}
                  data={data}
                  dataKey="d"
                  name={law.name}
                  stroke={SERIES_COLOR[law.key]}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
              {LAWS.map((law) => (
                <ReferenceDot
                  key={`dot-${law.key}`}
                  x={multiplier(ratio, law.a)}
                  y={Math.pow(multiplier(ratio, law.a), law.rho)}
                  r={5}
                  fill={SERIES_COLOR[law.key]}
                  stroke="var(--card)"
                  strokeWidth={2}
                  ifOverflow="discard"
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

export function Allocation({ initialStep = 40 }: { initialStep?: number }) {
  const [step, setStep] = useState(initialStep);
  const ratio = ratioFromStep(step);
  return (
    <section id="slider" className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Spend more compute</h2>
        <p className="text-sm text-muted-foreground">
          Each law is normalized to 1x at a reference budget, as in the paper&apos;s Figure 9. Data units differ (clips,
          visual tokens, text tokens), so only growth is comparable, never raw sizes.
        </p>
      </div>
      <Card size="sm">
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm text-muted-foreground">Compute budget</span>
            <span className="font-mono text-2xl font-semibold" data-testid="compute-ratio">
              {fmtMult(ratio)}
            </span>
          </div>
          <Slider
            value={[step]}
            min={0}
            max={STEPS}
            step={1}
            onValueChange={(v) => setStep(Array.isArray(v) ? v[0] : v)}
            aria-label="Compute multiplier, log scale"
          />
          <div className="flex justify-between font-mono text-xs text-muted-foreground">
            <span>1x</span>
            <span>10x</span>
            <span>100x</span>
            <span>1,000x</span>
            <span>10,000x</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1 font-medium">Law</th>
                  <th className="py-1 font-medium">Model size</th>
                  <th className="py-1 font-medium">Data</th>
                  <th className="py-1 font-medium">Reducible loss</th>
                </tr>
              </thead>
              <tbody>
                {LAWS.map((law) => (
                  <tr key={law.key} className="border-t">
                    <td className="py-1.5">
                      <span className="mr-2 inline-block size-2.5 rounded-full" style={{ background: SERIES_COLOR[law.key] }} />
                      {law.name}
                    </td>
                    <td className="py-1.5 font-mono">{fmtMult(multiplier(ratio, law.a))}</td>
                    <td className="py-1.5 font-mono">
                      {fmtMult(multiplier(ratio, law.b))} <span className="text-xs text-muted-foreground">{law.dataUnit}</span>
                    </td>
                    <td className="py-1.5 font-mono">{fmtMult(multiplier(ratio, -law.gamma))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-4 lg:grid-cols-3">
        <MultChart
          title="Optimal model size"
          description="N* grows as compute^a. a = 0.699 for LeVJEPA, 0.544 Chimera, 0.457 Chinchilla."
          exponent="a"
          ratio={ratio}
        />
        <MultChart
          title="Optimal data"
          description="D* grows as compute^b. b = 0.342 for LeVJEPA, 0.456 Chimera, 0.543 Chinchilla."
          exponent="b"
          ratio={ratio}
        />
        <RhoChart ratio={ratio} />
      </div>
    </section>
  );
}

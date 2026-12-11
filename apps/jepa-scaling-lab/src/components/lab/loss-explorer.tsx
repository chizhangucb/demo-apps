"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { BATCH_CLIPS, ENCODERS, FULL_RUN_UPDATES, HELD_OUT, MAIN_LAW, T_BVD_PASS_END } from "@/lib/data";
import { predictLoss } from "@/lib/scaling";
import { fmtCount, fmtSci } from "./format";

const LAW = MAIN_LAW.value;
const FULL_RUN_T = FULL_RUN_UPDATES.value * BATCH_CLIPS;
const T_MIN = 6; // log10 clip draws
const T_MAX = 9.5;
const T_STEPS = 140;

const tFromStep = (s: number) => Math.pow(10, T_MIN + ((T_MAX - T_MIN) * s) / T_STEPS);
const stepFromT = (t: number) => Math.round(((Math.log10(t) - T_MIN) / (T_MAX - T_MIN)) * T_STEPS);

const PARTS = [
  { key: "floor", label: "Floor E", color: "var(--muted-foreground)" },
  { key: "modelTerm", label: "Model term", color: "var(--series-1)" },
  { key: "dataTerm", label: "Data term", color: "var(--series-2)" },
] as const;

export function LossExplorer() {
  const [preset, setPreset] = useState<string>("ViT-L");
  const [customM, setCustomM] = useState("303.1");
  const [T, setT] = useState(FULL_RUN_T);
  const tStep = stepFromT(T);

  const N = preset === "custom" ? Math.max(1, Number(customM) || 0) * 1e6 : ENCODERS.value.find((e) => e.name === preset)!.params;
  const r = predictLoss(N, T);
  const bvdPasses = T / T_BVD_PASS_END.value; // BVD gets 70% of draws and finishes its pass at 1.39e8
  const maxBar = Math.max(r.loss, 0.4);

  return (
    <section id="loss" className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Loss explorer (converged law)</h2>
        <p className="text-sm text-muted-foreground">
          Predicted test loss on the full 170,000-hour corpus after T clip draws, from paper Eq. (9) with N_eff (Eq. 8)
          and D_eff (Eq. 6). Held-out check: {HELD_OUT.value.mapeAll}% mean error across all checkpoints of{" "}
          {HELD_OUT.value.runs} unseen ViT-L runs, {HELD_OUT.value.mapeConverged}% at convergence, worst{" "}
          {HELD_OUT.value.mapeMax}%.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <Card size="sm" className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Inputs</CardTitle>
            <CardDescription>Pick an encoder from the paper&apos;s ladder or type a size.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Encoder">
              {[...ENCODERS.value.map((e) => e.name), "custom"].map((name) => (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={preset === name}
                  onClick={() => setPreset(name)}
                  className={`rounded-md border px-2.5 py-1 text-sm transition-colors ${
                    preset === name ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
                  }`}
                >
                  {name === "custom" ? "Custom" : name}
                </button>
              ))}
            </div>
            {preset === "custom" ? (
              <div className="space-y-1.5">
                <Label htmlFor="custom-n">Encoder parameters (millions)</Label>
                <Input id="custom-n" inputMode="decimal" value={customM} onChange={(e) => setCustomM(e.target.value)} />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {preset}: {fmtCount(N)} parameters
              </p>
            )}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label>Clip draws T</Label>
                <span className="font-mono text-sm">{fmtSci(T)}</span>
              </div>
              <Slider value={[tStep]} min={0} max={T_STEPS} step={1} onValueChange={(v) => setT(tFromStep(Array.isArray(v) ? v[0] : v))} aria-label="Clip draws, log scale" />
              <div className="flex flex-wrap gap-2 text-xs">
                <button type="button" className="rounded border px-2 py-0.5 hover:bg-muted" onClick={() => setT(T_BVD_PASS_END.value)}>
                  End of first BVD pass (1.39e8)
                </button>
                <button type="button" className="rounded border px-2 py-0.5 hover:bg-muted" onClick={() => setT(FULL_RUN_T)}>
                  Full run (299,362 x 1,024)
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                {bvdPasses.toFixed(2)} passes over BVD. Training compute C = F(N) T = {fmtSci(r.computeFlops)} FLOPs (
                {(r.computeFlops / 1e18).toFixed(1)} EFLOPs, Eq. 5).
              </p>
            </div>
          </CardContent>
        </Card>
        <Card size="sm" className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Predicted test loss <Badge variant="secondary">calculator</Badge>
            </CardTitle>
            <CardDescription className="font-mono">
              loss = 0.110 + 7.969 N_eff^-0.264 + 25.483 D_eff^-0.326
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="font-mono text-4xl font-semibold" data-testid="loss-value">
              {r.loss.toFixed(4)}
            </div>
            <div className="flex h-4 w-full gap-0.5 overflow-hidden rounded" aria-hidden>
              {PARTS.map((p) => (
                <div key={p.key} style={{ width: `${(r[p.key] / maxBar) * 100}%`, background: p.color }} />
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {PARTS.map((p) => (
                <div key={p.key} className="rounded-md border p-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="inline-block size-2.5 rounded-full" style={{ background: p.color }} />
                    {p.label}
                  </div>
                  <div className="font-mono text-lg">{r[p.key].toFixed(4)}</div>
                  <div className="text-xs text-muted-foreground">
                    {p.key === "floor" && "Loss that remains with infinite model and data, partly from the SIGReg term."}
                    {p.key === "modelTerm" && `7.969 x N_eff^-0.264 with N_eff = ${fmtCount(r.Neff)}.`}
                    {p.key === "dataTerm" && `25.483 x D_eff^-0.326 with D_eff = ${fmtCount(r.Deff)} clips.`}
                  </div>
                </div>
              ))}
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
              <dt className="text-muted-foreground">N_eff / N</dt>
              <dd className="font-mono">{(r.Neff / r.N).toFixed(3)}</dd>
              <dt className="text-muted-foreground">D_eff / T</dt>
              <dd className="font-mono">{(r.Deff / r.T).toFixed(3)}</dd>
              <dt className="text-muted-foreground">Segments seen</dt>
              <dd className="font-mono">{fmtCount(r.sSeen)}</dd>
              <dt className="text-muted-foreground">Ref. capacity K</dt>
              <dd className="font-mono">{fmtCount(r.K)}</dd>
            </dl>
            <p className="text-xs text-muted-foreground">
              N_eff equals N up to the reference capacity K (Eq. 7), the compute-optimal size for the distinct segments
              seen; beyond K extra parameters count less (tau_N = {LAW.tauN}). D_eff counts each segment&apos;s first
              visit fully and repeats with exponentially falling weight (tau_D = {LAW.tauD}). Segment counts per source
              are derived from the paper&apos;s stated pass counts; see Sources.
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

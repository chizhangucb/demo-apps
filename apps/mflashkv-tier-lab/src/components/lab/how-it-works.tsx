"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { bandwidthScaling, gpuIssuedMiops, readLatency, readLatencySource } from "@/data/published";

const STEPS = [
  {
    title: "1. Pick the missing blocks",
    body: "Two layers ahead, the model already knows which 16-token KV blocks attention will read. Blocks not in the HBM cache become 4 KiB read requests, built by the GPU kernel itself.",
  },
  {
    title: "2. Ring the doorbell",
    body: "The kernel writes the requests into the submission queue of an IoLink (one NVMe queue pair) and rings the SSD's doorbell. No CPU touches the read, locally or over RoCEv2.",
  },
  {
    title: "3. Blocks land in GPU memory",
    body: "The SSD reads each 4 KiB block and writes it straight into a reserved HBM slot. A 64-block batch completes in 137 us (P50), only 2.1x a single remote read.",
  },
  {
    title: "4. Finish before attention",
    body: "Completions arrive on the completion queue while earlier layers compute. The kernel drains them just before this layer's attention needs the blocks, so decode rarely waits.",
  },
];

export function HowItWorks() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 2200);
    return () => clearInterval(t);
  }, [playing]);

  const on = (i: number) => (step === i ? 1 : 0.25);

  return (
    <Card id="how">
      <CardHeader>
        <CardTitle className="text-xl">How MFlashKV reads KV from SSD</CardTitle>
        <CardDescription>
          A GPU warp drives the NVMe queue directly. Simplified from the README and Sections 5 and 7 of the paper.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-3">
          <svg viewBox="0 0 560 300" className="w-full rounded-lg border bg-muted/20" role="img" aria-label="GPU to SSD read path diagram">
            <defs>
              <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0,0 L10,5 L0,10 z" fill="var(--muted-foreground)" />
              </marker>
            </defs>
            {/* GPU */}
            <rect x="16" y="20" width="200" height="260" rx="12" fill="var(--card)" stroke="var(--tier-hbm)" strokeWidth="2" />
            <text x="116" y="44" textAnchor="middle" className="fill-foreground text-[14px] font-semibold">GPU</text>
            <g opacity={on(0)} className="transition-opacity duration-500">
              <rect x="32" y="60" width="168" height="56" rx="8" fill="var(--tier-hbm)" fillOpacity="0.15" stroke="var(--tier-hbm)" />
              <text x="116" y="82" textAnchor="middle" className="fill-foreground text-[12px]">kernel builds</text>
              <text x="116" y="100" textAnchor="middle" className="fill-foreground text-[12px]">4 KiB read requests</text>
            </g>
            <g opacity={Math.max(on(2), on(3))} className="transition-opacity duration-500">
              <rect x="32" y="196" width="168" height="68" rx="8" fill="var(--tier-hbm)" fillOpacity="0.15" stroke="var(--tier-hbm)" />
              <text x="116" y="216" textAnchor="middle" className="fill-foreground text-[12px]">HBM cache slots</text>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <rect key={i} x={44 + i * 25} y="228" width="20" height="24" rx="3"
                  fill={step >= 2 && i < 4 ? "var(--tier-ssd)" : "var(--muted)"} className="transition-colors duration-500" />
              ))}
            </g>

            {/* IoLink */}
            <rect x="240" y="60" width="96" height="200" rx="10" fill="var(--card)" stroke="var(--border)" strokeWidth="2" strokeDasharray="5 4" />
            <text x="288" y="82" textAnchor="middle" className="fill-foreground text-[12px] font-semibold">IoLink</text>
            <g opacity={on(1)} className="transition-opacity duration-500">
              <rect x="252" y="96" width="72" height="40" rx="6" fill="var(--muted)" />
              <text x="288" y="120" textAnchor="middle" className="fill-foreground text-[11px]">SQ</text>
            </g>
            <g opacity={on(3)} className="transition-opacity duration-500">
              <rect x="252" y="200" width="72" height="40" rx="6" fill="var(--muted)" />
              <text x="288" y="224" textAnchor="middle" className="fill-foreground text-[11px]">CQ</text>
            </g>

            {/* SSD */}
            <rect x="360" y="20" width="184" height="260" rx="12" fill="var(--card)" stroke="var(--tier-ssd)" strokeWidth="2" />
            <text x="452" y="44" textAnchor="middle" className="fill-foreground text-[14px] font-semibold">NVMe SSD</text>
            <g opacity={on(1)} className="transition-opacity duration-500">
              <circle cx="452" cy="104" r="20" fill="var(--sys-janus)" fillOpacity="0.25" stroke="var(--sys-janus)" />
              <text x="452" y="108" textAnchor="middle" className="fill-foreground text-[10px]">doorbell</text>
            </g>
            <g opacity={on(2)} className="transition-opacity duration-500">
              {[0, 1, 2, 3].map((i) => (
                <rect key={i} x={384 + i * 38} y="160" width="30" height="30" rx="4" fill="var(--tier-ssd)" fillOpacity="0.8" />
              ))}
              <text x="452" y="212" textAnchor="middle" className="fill-foreground text-[11px]">4 KiB blocks</text>
            </g>
            <text x="452" y="262" textAnchor="middle" className="fill-muted-foreground text-[10px]">target module owns the controller</text>

            {/* Arrows */}
            <line x1="200" y1="88" x2="250" y2="112" stroke="var(--muted-foreground)" strokeWidth="2" markerEnd="url(#arr)" opacity={on(1) === 1 || step === 0 ? 1 : 0.3} />
            <line x1="324" y1="112" x2="430" y2="104" stroke="var(--muted-foreground)" strokeWidth="2" markerEnd="url(#arr)" opacity={step === 1 ? 1 : 0.3} />
            <path d="M384 190 C 300 280, 240 260, 204 236" fill="none" stroke="var(--tier-ssd)" strokeWidth="2" markerEnd="url(#arr)" opacity={step === 2 ? 1 : 0.3} />
            <line x1="400" y1="196" x2="326" y2="220" stroke="var(--muted-foreground)" strokeWidth="2" markerEnd="url(#arr)" opacity={step === 3 ? 1 : 0.3} />

            {/* moving packet */}
            {step === 1 && <circle r="6" fill="var(--sys-janus)"><animateMotion dur="1.4s" repeatCount="indefinite" path="M200 88 L288 116 L430 104" /></circle>}
            {step === 2 && <rect width="12" height="12" rx="2" fill="var(--tier-ssd)"><animateMotion dur="1.4s" repeatCount="indefinite" path="M384 190 C 300 280, 240 260, 204 236" /></rect>}
            {step === 3 && <circle r="6" fill="var(--muted-foreground)"><animateMotion dur="1.4s" repeatCount="indefinite" path="M400 196 L326 220 L200 230" /></circle>}
          </svg>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause" : "Play"}>
              {playing ? <Pause /> : <Play />}
            </Button>
            {STEPS.map((s, i) => (
              <Button key={s.title} size="sm" variant={i === step ? "default" : "ghost"} onClick={() => { setStep(i); setPlaying(false); }}>
                {i + 1}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="min-h-32 rounded-lg border p-4">
            <div className="font-medium">{STEPS[step].title}</div>
            <p className="mt-1 text-sm text-muted-foreground">{STEPS[step].body}</p>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-medium">Measured 4 KiB read latency (us)</h3>
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground">
                <tr className="border-b"><th className="py-1 font-medium">Path</th><th className="py-1 font-medium">Blocks</th><th className="py-1 font-medium">P50</th><th className="py-1 font-medium">P99</th></tr>
              </thead>
              <tbody className="font-mono tabular-nums">
                {readLatency.map((r) => (
                  <tr key={r.path} className="border-b last:border-0">
                    <td className="py-1 font-sans">{r.path}</td><td>{r.blocks}</td><td>{r.p50.toFixed(1)}</td><td>{r.p99.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-xs text-muted-foreground">{readLatencySource}</p>
          </div>
          <ul className="space-y-1 text-sm text-muted-foreground">
            <li>GPU-issued random reads: <b className="text-foreground">{gpuIssuedMiops.value} MIOPS</b> on 8 SSDs ({gpuIssuedMiops.source}).</li>
            <li>Bandwidth grows <b className="text-foreground">{bandwidthScaling.value}x</b> from 1 to 8 SSDs, 99.0% of linear ({bandwidthScaling.source}).</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

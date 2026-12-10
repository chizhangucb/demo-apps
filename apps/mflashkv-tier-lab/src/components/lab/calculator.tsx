"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  ASSUMED_DECODE_NODES,
  computeTiers,
  DEFAULT_SESSIONS,
  DEFAULT_TOKENS_PER_SESSION,
  DRAM_CAPACITY_GB,
  formatCost,
  formatGB,
  gbPerSession,
  HBM_CAPACITY_GB,
  KV_BYTES_PER_TOKEN,
  tokensForGB,
  totalKvGB,
} from "@/lib/tiers";
import { medianSessionGB, tierCost } from "@/data/published";

export const TIER_COLOR = {
  hbm: "var(--tier-hbm)",
  dram: "var(--tier-dram)",
  ssd: "var(--tier-ssd)",
} as const;

const SESSION_PRESETS = [768, 1152, 1536, 1920];
const TOKEN_PRESETS = [
  { label: "107K (replay resident)", tokens: DEFAULT_TOKENS_PER_SESSION },
  { label: `${medianSessionGB.value} GB median session`, tokens: tokensForGB(medianSessionGB.value) },
  { label: "1M context", tokens: 1_000_000 },
];

function one(v: number | readonly number[]): number {
  return Array.isArray(v) ? (v as number[])[0] : (v as number);
}

export function Calculator() {
  const [sessions, setSessions] = useState(DEFAULT_SESSIONS);
  const [tokens, setTokens] = useState(DEFAULT_TOKENS_PER_SESSION);

  const total = totalKvGB(sessions, tokens);
  const tiers = useMemo(() => computeTiers(total), [total]);
  const maxCap = Math.max(DRAM_CAPACITY_GB, total) * 1.08;

  return (
    <Card id="calculator" className="h-full">
      <CardHeader>
        <CardTitle className="text-lg">Where does the KV cache fit?</CardTitle>
        <CardDescription>
          Estimate from published per-GB prices and the paper&apos;s testbed capacities. Not a quote.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <label className="text-sm font-medium" htmlFor="sessions">Concurrent agent sessions</label>
            <span className="font-mono text-lg tabular-nums" data-testid="sessions">{sessions.toLocaleString()}</span>
          </div>
          <Slider
            id="sessions"
            aria-label="Concurrent agent sessions"
            min={64}
            max={4992}
            step={16}
            value={[sessions]}
            onValueChange={(v) => setSessions(one(v))}
          />
          <div className="flex flex-wrap gap-2">
            {SESSION_PRESETS.map((n) => (
              <Button key={n} size="sm" variant={n === sessions ? "default" : "outline"} onClick={() => setSessions(n)}>
                {n.toLocaleString()}
              </Button>
            ))}
            <span className="self-center text-xs text-muted-foreground">session counts the paper ran</span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <label className="text-sm font-medium" htmlFor="tokens">History per session</label>
            <span className="font-mono text-lg tabular-nums">
              {(tokens / 1000).toFixed(0)}K tokens
              <span className="ml-2 text-sm text-muted-foreground">= {formatGB(gbPerSession(tokens))}</span>
            </span>
          </div>
          <Slider
            id="tokens"
            aria-label="History tokens per session"
            min={8_000}
            max={1_000_000}
            step={1_000}
            value={[tokens]}
            onValueChange={(v) => setTokens(one(v))}
          />
          <div className="flex flex-wrap gap-2">
            {TOKEN_PRESETS.map((p) => (
              <Button key={p.label} size="sm" variant={p.tokens === tokens ? "default" : "outline"} onClick={() => setTokens(p.tokens)}>
                {p.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="rounded-lg border bg-muted/30 p-4">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Total KV to hold</div>
          <div className="font-mono text-3xl font-semibold tabular-nums" data-testid="total">{formatGB(total)}</div>
        </div>

        <div className="space-y-4">
          {tiers.map((t) => {
            const capW = t.capacityGB === null ? 100 : (t.capacityGB / maxCap) * 100;
            const useW = Math.min((total / maxCap) * 100, 100);
            return (
              <div key={t.id} className="space-y-1.5" data-testid={`tier-${t.id}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="size-3 rounded-sm" style={{ background: TIER_COLOR[t.id] }} />
                    <span className="font-medium">{t.label}</span>
                    <span className="text-xs text-muted-foreground">
                      ${tierCost[t.id].low === tierCost[t.id].high ? tierCost[t.id].low : `${tierCost[t.id].low} to ${tierCost[t.id].high}`}/GB
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm tabular-nums">{formatCost(t.costLow, t.costHigh)}</span>
                    {t.fits ? (
                      <Badge variant="secondary" className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">fits</Badge>
                    ) : (
                      <Badge variant="destructive">overflow</Badge>
                    )}
                  </div>
                </div>
                <div className="relative h-5 overflow-hidden rounded bg-muted">
                  <div
                    className="absolute inset-y-0 left-0 border-r-2 border-dashed border-foreground/40"
                    style={{ width: `${capW}%`, background: "color-mix(in oklab, var(--muted-foreground) 12%, transparent)" }}
                  />
                  <div
                    className="absolute inset-y-1 left-0 rounded-sm transition-all duration-300"
                    style={{
                      width: `${t.fits ? useW : capW}%`,
                      background: TIER_COLOR[t.id],
                    }}
                  />
                  {!t.fits && (
                    <div
                      className="absolute inset-y-1 rounded-sm opacity-70 transition-all duration-300"
                      style={{
                        left: `${capW}%`,
                        width: `${useW - capW}%`,
                        background: "repeating-linear-gradient(45deg, var(--destructive) 0 6px, transparent 6px 10px)",
                      }}
                    />
                  )}
                </div>
                <div className="text-xs text-muted-foreground">
                  {t.capacityGB === null
                    ? "Pool capacity grows by adding SSDs (paper: PB scale, Figure 1)."
                    : `Capacity ${formatGB(t.capacityGB)}, ${t.usedPct!.toFixed(0)}% used`}
                </div>
              </div>
            );
          })}
        </div>

        <Sheet>
          <SheetTrigger render={<Button variant="outline" className="w-full" />}>How this is computed</SheetTrigger>
          <SheetContent className="overflow-y-auto sm:max-w-lg">
            <SheetHeader>
              <SheetTitle>How this is computed</SheetTitle>
              <SheetDescription>Every input is a published number unless marked as an assumption.</SheetDescription>
            </SheetHeader>
            <div className="space-y-4 px-4 pb-6 text-sm leading-relaxed">
              <Formula title="KV bytes per token">
                256 B per token per layer (FP8 shared KV, Section 5.4, p.14) x 68 layers (Section 3, p.7) ={" "}
                <b>{KV_BYTES_PER_TOKEN.toLocaleString()} B</b>. The compressed index (18 B per token per layer)
                always stays in HBM and is left out here.
              </Formula>
              <Formula title="Total KV">
                sessions x history tokens x {KV_BYTES_PER_TOKEN.toLocaleString()} B / 10^9 = GB.
              </Formula>
              <Formula title="Cost per tier">
                total GB x $/GB from Figure 1 (p.1): HBM $220, DRAM $10 to $34, SSD $1.25. This is the
                price of the memory alone, not a server quote.
              </Formula>
              <Formula title="HBM capacity">
                5.45M tokens per decode rank (Section 8.2, p.23) x 16 ranks (Section 8.1, p.21) x{" "}
                {KV_BYTES_PER_TOKEN.toLocaleString()} B = <b>{formatGB(HBM_CAPACITY_GB)}</b>.
              </Formula>
              <Formula title="DRAM capacity">
                1.4 TB pinned store per decode node (Section 8.1, p.21) x {ASSUMED_DECODE_NODES} decode nodes ={" "}
                <b>{formatGB(DRAM_CAPACITY_GB)}</b>. The node count is an assumption (16 ranks at 8 GPUs per
                node); the paper does not state it. A node has at most 4 TB of DRAM (Section 1, p.3).
              </Formula>
              <Formula title="Default history">
                107K tokens: 7.7M resident tokens per rank at 1,152 sessions x 16 ranks / 1,152 (Section 8.2,
                p.23). With it, 768 sessions fit in HBM, 1,152 overflow HBM but fit DRAM, and 1,920 only fit
                on SSD, matching the paper&apos;s account.
              </Formula>
            </div>
          </SheetContent>
        </Sheet>
      </CardContent>
    </Card>
  );
}

function Formula({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-md border p-3">
      <div className="mb-1 font-medium">{title}</div>
      <div className="text-muted-foreground">{children}</div>
    </div>
  );
}

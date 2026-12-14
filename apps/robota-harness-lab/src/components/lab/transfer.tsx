"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Bar, Cite, COLORS, Section } from "./common";
import { LIBERO, MODELS, SETTING_LABEL, src, type ModelId, type Setting } from "@/lib/data";

export function Transfer() {
  const [id, setId] = useState<ModelId>("astra");
  const m = MODELS.find((x) => x.id === id)!;
  const settings = (Object.keys(SETTING_LABEL) as Setting[]).filter((s) => m.results[s]);
  return (
    <Section id="transfer" kicker="Transfer" title="Hand the Opus-built harness to another model">
      <div className="flex flex-wrap gap-2">
        {MODELS.map((x) => (
          <Button key={x.id} variant={id === x.id ? "default" : "outline"} size="sm" onClick={() => setId(x.id)} data-model={x.id}>{x.name}</Button>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-3 rounded-xl border p-4">
          <p className="font-medium">{m.name} on RoboDojo (340 episodes per setting)</p>
          <p className="text-sm text-muted-foreground">{m.note}</p>
          {settings.map((s) => {
            const r = m.results[s]!;
            return (
              <Bar key={s} label={SETTING_LABEL[s]} value={r.success} max={100} color={COLORS[s]}
                right={`${r.success.toFixed(1)}%${r.count !== undefined ? ` (${r.count}/340)` : ""}${r.score !== undefined ? `, score ${r.score.toFixed(3)}` : ""}`} />
            );
          })}
          <div className="flex gap-3"><Cite source={m.results.harness!.source} /></div>
          {id === "kimi" && <p className="text-xs text-muted-foreground">Kimi was not tested with the pre-training harness.</p>}
        </div>
        <div className="space-y-3">
          <div className="space-y-2 rounded-xl border p-4 text-sm">
            <p className="font-medium">New benchmark: LIBERO</p>
            <p className="text-muted-foreground">Same strategy and native tools, a new platform adapter and profile for a single-arm Panda.</p>
            <ul className="space-y-1">
              <li>Opus 5.5, LIBERO-Long unseen starts: <b>{LIBERO.opus.before.n}/50 to {LIBERO.opus.after.n}/50</b> (56% to 80%), median model calls {LIBERO.opus.callsBefore} to {LIBERO.opus.callsAfter}, cost ${LIBERO.opus.costBefore} to ${LIBERO.opus.costAfter} per episode.</li>
              <li>Base Qwen3.8-27B (no robot training): <b>{LIBERO.qwen.before.n}/48 to {LIBERO.qwen.after.n}/48</b> (2% to 38%).</li>
            </ul>
            <Cite source={src.t5} />
          </div>
          <div className="space-y-2 rounded-xl border p-4 text-sm">
            <p className="font-medium">Real robot</p>
            <p className="text-muted-foreground">Post-training in a real-to-sim rebuild of a dual-arm YAM cell transferred to the real robot for Mahjong Kong and Logo Assembly. Real failures go back to the simulation before the next real run.</p>
            <Cite source={src.s44} />
          </div>
        </div>
      </div>
    </Section>
  );
}

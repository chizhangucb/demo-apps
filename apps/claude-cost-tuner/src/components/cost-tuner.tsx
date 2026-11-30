"use client";

import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { EffortRecord, RunRecord } from "@/lib/types";
import { AuditView } from "./audit-view";
import { EffortView } from "./effort-view";
import { RunView } from "./run-view";

export function CostTuner({
  run,
  effort,
  auditPrompt,
  estimateUsd,
  sources,
}: {
  run: RunRecord;
  effort: EffortRecord;
  auditPrompt: string;
  estimateUsd: number;
  sources: React.ReactNode;
}) {
  const [live, setLive] = useState(false);
  const [tab, setTab] = useState("run");
  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((j) => setLive(Boolean(j.live)))
      .catch(() => setLive(false));
    // Deep links (#effort, #audit) are read after mount; hash changes are external events.
    const fromHash = () => {
      const h = window.location.hash.slice(1);
      if (["run", "effort", "audit", "sources"].includes(h)) setTab(h);
    };
    window.addEventListener("hashchange", fromHash);
    const id = window.setTimeout(fromHash, 0);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      window.clearTimeout(id);
    };
  }, []);

  return (
    <Tabs
      value={tab}
      onValueChange={(v) => {
        setTab(String(v));
        history.replaceState(null, "", `#${v}`);
      }}
      className="gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TabsList>
          <TabsTrigger value="run">Cache meter</TabsTrigger>
          <TabsTrigger value="effort">Effort sweep</TabsTrigger>
          <TabsTrigger value="audit">Prompt audit</TabsTrigger>
          <TabsTrigger value="sources">Sources</TabsTrigger>
        </TabsList>
        <span className={`text-xs ${live ? "text-emerald-700" : "text-muted-foreground"}`} data-testid="live-status">
          {live ? "Live mode available" : "No key on server: recorded or placeholder data only"}
        </span>
      </div>
      <TabsContent value="run">
        <RunView recorded={run} live={live} estimateUsd={estimateUsd} />
      </TabsContent>
      <TabsContent value="effort">
        <EffortView recorded={effort} live={live} />
      </TabsContent>
      <TabsContent value="audit">
        <AuditView initial={auditPrompt} live={live} />
      </TabsContent>
      <TabsContent value="sources">{sources}</TabsContent>
    </Tabs>
  );
}

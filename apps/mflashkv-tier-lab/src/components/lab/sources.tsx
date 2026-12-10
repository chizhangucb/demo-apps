import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BOOKMARK_URL,
  corrections,
  medianSessionGB,
  PAPER_URL,
  REPO_URL,
  repoStats,
  SNAPSHOT_COMMIT,
  throughputVsHbmAt768,
} from "@/data/published";

const ROWS: [string, string][] = [
  ["Cost per GB: HBM $220, DRAM $10 to $34, SSD $1.25", "Figure 1, p.1"],
  ["DRAM about 22x the cost of SSD; a node has up to 4 TB DRAM", "Section 1, p.3"],
  [`Median DeepSWE session KV ${medianSessionGB.value} GB`, "Section 2, p.6"],
  ["MiniMax-M4: 3T-parameter class, 68 layers; 32 SSDs across 4 nodes over RoCEv2", "Section 3, p.7"],
  ["4 KiB read latency: 32.3 / 65.6 / 137.0 / 802.1 us P50", "Table 1, Section 3, p.7"],
  ["28.2 MIOPS GPU-issued random reads on 8 SSDs", "Section 3, p.8"],
  ["Main KV 256 B per token per layer (FP8); index 18 B per token per layer", "Sections 3 and 5.3 to 5.4, pp.9, 14"],
  ["Workload: 429 sessions x 10 replicas, 51,225 requests, 114.4K prompt, 0.77K output", "Section 8.1, p.21"],
  ["16 decode ranks; 1.4 TB DRAM store per decode node", "Section 8.1, p.21"],
  ["TPOT, throughput, read stall at 768 / 1,152 / 1,536 / 1,920 sessions", "Figure 13, p.22"],
  [`MFlashKV at ${throughputVsHbmAt768.value}% of All-HBM throughput at 768 sessions`, "Section 8.2, p.22"],
  ["5.45M-token HBM pool per rank; 7.7M resident tokens per rank at 1,152", "Section 8.2, p.23"],
  ["7.92x bandwidth from 1 to 8 SSDs (99.0% of linear)", "Section 8.5, p.28"],
];

export function Sources() {
  return (
    <Card id="sources">
      <CardHeader>
        <CardTitle className="text-xl">Sources and provenance</CardTitle>
        <CardDescription>Every number in this app, and where it comes from in the paper.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 text-sm">
          <ul className="space-y-2">
            <li>
              <b>Announcement:</b>{" "}
              <a className="underline underline-offset-4" href={BOOKMARK_URL} target="_blank" rel="noreferrer">Ryan Lee on X, 2026-12-06</a>
            </li>
            <li>
              <b>Code:</b>{" "}
              <a className="underline underline-offset-4" href={REPO_URL} target="_blank" rel="noreferrer">github.com/MiniMax-AI/MFlashKV</a>{" "}
              ({repoStats.stars.toLocaleString()} stars, {repoStats.forks} forks as of {repoStats.fetched}; snapshot{" "}
              <code className="text-xs">{SNAPSHOT_COMMIT.slice(0, 7)}</code>)
            </li>
            <li>
              <b>Paper:</b>{" "}
              <a className="underline underline-offset-4" href={PAPER_URL} target="_blank" rel="noreferrer">
                MFlashKV: LLM Model and Storage Infrastructure Co-Design for High-Performance Sparse Attention Serving
              </a>{" "}
              (MiniMax, 2026, 35 pages)
            </li>
            <li>
              <b>License:</b> MFlashKV is MIT licensed, Copyright (c) 2026 MiniMax-AI. This app ships none of its code.
            </li>
          </ul>
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
            <div className="font-medium">This demo does not run MFlashKV</div>
            <p className="mt-1 text-muted-foreground">
              MFlashKV needs a Hopper-or-newer NVIDIA GPU (or Ascend 950), a dedicated NVMe SSD, and a Linux kernel
              module (<code>mflashkv_target.ko</code>) that takes exclusive control of the SSD controller. A browser
              cannot do any of that. Everything here is computed from published numbers.
            </p>
          </div>
          <div>
            <div className="mb-1 font-medium">Checked against the PDF</div>
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              {corrections.map((c) => <li key={c}>{c}</li>)}
            </ul>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr className="border-b"><th className="py-2 pr-4 font-medium">Number</th><th className="py-2 font-medium">Where</th></tr>
            </thead>
            <tbody>
              {ROWS.map(([n, w]) => (
                <tr key={n} className="border-b align-top last:border-0">
                  <td className="py-2 pr-4">{n}</td>
                  <td className="whitespace-nowrap py-2 text-muted-foreground">{w}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

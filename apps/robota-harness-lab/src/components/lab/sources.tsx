import { Section } from "./common";
import { AUTHORS, BLOG, BOOKMARK, PAPER, REPO, REPO_FACTS, SITE, TOOLS } from "@/lib/data";

const L = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="underline underline-offset-2">{children}</a>
);

export function Sources() {
  return (
    <Section id="sources" kicker="Provenance" title="Sources and limits">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2 text-sm">
          <p><b>Paper:</b> {AUTHORS}. <i>Robota-RSI: Toward Unified Harness Pre-Training, Consolidation, and Post-Training for Robot-Use Agents.</i> <L href={PAPER}>arXiv:2612.13193</L> v1, 8 Dec 2026 (arXiv non-exclusive license).</p>
          <p><b>Project site:</b> <L href={SITE}>main page</L>, <L href={BLOG}>blog</L>, <L href={TOOLS}>tools</L>. <b>Bookmark:</b> <L href={BOOKMARK}>x.com post</L>.</p>
          <p><b>Site repo:</b> <L href={REPO}>robota-ai/robota-rsi</L>, {REPO_FACTS.stars} star, {REPO_FACTS.forks} forks as of {REPO_FACTS.checked}, <b>no license file</b>. It holds the website, not the harness code.</p>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>RoboDojo success and score: Tables 1, 2, 4. Kimi K3.1 Pro: Sec. 4.5.</li>
            <li>Consolidation changes, cost and tokens: Table 2 and Sec. 4.2. The no-harness cost comparison covers 28 jointly solved layouts.</li>
            <li>RoboWild final progress: Table 3 (and Table 9). Development curves: Fig. 9, endpoints from the paper text, middle points read from the project blog chart.</li>
            <li>LIBERO: Table 5. Real robot: Sec. 4.4. carry and tool families: Sec. 2.3, Fig. 5. Tool counts: tools page.</li>
          </ul>
        </div>
        <div className="space-y-3 rounded-xl border bg-muted/40 p-4 text-sm">
          <p className="font-medium">What this page is not</p>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>No simulator or model runs here. RoboDojo needs a GPU simulator and the harness code is not public.</li>
            <li>No per-episode traces are published, so nothing here replays a recorded run. The grids, episode clock and carry walk-through are our own illustrations of published means and descriptions.</li>
            <li>Nothing is copied from the project: no code, JSON, images, posters or videos. Numbers and short attributed facts only, with links.</li>
          </ul>
        </div>
      </div>
    </Section>
  );
}

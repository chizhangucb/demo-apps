import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AUTHORS,
  BOOKMARK_URL,
  DATA_REPO_URL,
  DOWNSTREAM_R,
  ENCODERS,
  FLOPS_FIT,
  FRESH_LAWS,
  FULL_RUN_UPDATES,
  HELD_OUT,
  HF_URL,
  MAIN_LAW,
  NOMINAL_PASS_LAW,
  PAPER_HTML_URL,
  PAPER_TITLE,
  PAPER_URL,
  REPO_FACTS,
  REPO_URL,
  SEGMENTS,
  SITE_URL,
  SLOPE_CHANGE,
  SOURCES,
  T_BVD_PASS_END,
  TEN_X_PAPER,
} from "@/lib/data";
import { multiplier } from "@/lib/scaling";
import { Allocation, SERIES_COLOR } from "./allocation";
import { fmtCount, fmtMult } from "./format";
import { LossExplorer } from "./loss-explorer";

function Headline() {
  return (
    <section id="headline">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">10x more compute: where does it go?</CardTitle>
          <CardDescription className="text-base">
            Video JEPA puts most new compute into model size; Chinchilla splits it roughly evenly.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-3">
            {FRESH_LAWS.value.map((law) => (
              <div key={law.key} className="rounded-lg border p-4" style={{ borderTop: `4px solid ${SERIES_COLOR[law.key]}` }}>
                <div className="text-sm font-medium">{law.name}</div>
                <div className="mt-2 flex items-baseline gap-4">
                  <div>
                    <div className="font-mono text-3xl font-semibold">{fmtMult(multiplier(10, law.a))}</div>
                    <div className="text-xs text-muted-foreground">model size</div>
                  </div>
                  <div>
                    <div className="font-mono text-3xl font-semibold">{fmtMult(multiplier(10, law.b))}</div>
                    <div className="text-xs text-muted-foreground">{law.dataUnit}</div>
                  </div>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  10^{law.a} and 10^{law.b}. {law.note}.
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Fresh-data exponents from paper Table 5. The paper rounds LeVJEPA to {TEN_X_PAPER.value.nominal.model}x model and{" "}
            {TEN_X_PAPER.value.nominal.data}x clips; the converged (main) law in its fresh-data limit gives{" "}
            {TEN_X_PAPER.value.main.model}x and {TEN_X_PAPER.value.main.data}x.
          </p>
        </CardContent>
      </Card>
    </section>
  );
}

function WhyItMatters() {
  return (
    <section id="why" className="space-y-4">
      <h2 className="text-xl font-semibold">Why it matters</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <Card size="sm">
          <CardHeader>
            <CardTitle>Lower test loss means better downstream skills</CardTitle>
            <CardDescription>Pearson r between pretraining test loss and downstream score (paper Fig. 7).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {DOWNSTREAM_R.value.map((d) => (
              <div key={d.task} className="flex items-start gap-3">
                <div className="w-16 shrink-0 font-mono text-lg font-semibold">{d.r.toFixed(3)}</div>
                <div>
                  <div className="text-sm font-medium">{d.task}</div>
                  <div className="text-xs text-muted-foreground">{d.meaning}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle>After the first pass, compute shifts to model size</CardTitle>
            <CardDescription>Converged law on the real corpus (paper Sec. 3.4, Fig. 6c).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-baseline gap-3 font-mono">
              <span className="text-3xl font-semibold">{SLOPE_CHANGE.value.before}</span>
              <span className="text-muted-foreground">to</span>
              <span className="text-3xl font-semibold">{SLOPE_CHANGE.value.after}</span>
            </div>
            <p>
              The slope of optimal clip draws against optimal encoder size drops at about {fmtCount(T_BVD_PASS_END.value)} clip
              draws, the end of the first pass over BVD-V-55M (70% of the mix). Once every video segment has been seen,
              more passes help less, so the optimum puts more of each extra FLOP into a bigger encoder.
            </p>
            <p className="text-xs text-muted-foreground">
              This app&apos;s own numerical optimum of Eq. (9), using the derived segment counts, reproduces both slopes to
              within 0.03 (unit test).
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

function Row({ k, v, src }: { k: string; v: React.ReactNode; src: string }) {
  return (
    <tr className="border-t align-top">
      <td className="py-1.5 pr-3 font-medium">{k}</td>
      <td className="py-1.5 pr-3 font-mono text-xs">{v}</td>
      <td className="py-1.5 text-xs text-muted-foreground">{src}</td>
    </tr>
  );
}

function Sources() {
  const m = MAIN_LAW.value;
  const np = NOMINAL_PASS_LAW.value;
  const f = FLOPS_FIT.value;
  return (
    <section id="sources" className="space-y-4">
      <h2 className="text-xl font-semibold">Sources and provenance</h2>
      <Card size="sm">
        <CardContent className="space-y-4 text-sm">
          <p className="rounded-md bg-muted p-3">
            Formulas and exponents from the paper. No model runs here; the encoders need multi-GPU AMD MI355X training.
          </p>
          <p>
            Paper:{" "}
            <a className="underline" href={PAPER_URL}>
              {PAPER_TITLE}
            </a>{" "}
            (arXiv:2612.06223 v2, 4 Dec 2026, CC BY 4.0;{" "}
            <a className="underline" href={PAPER_HTML_URL}>
              HTML
            </a>
            ). Authors: {AUTHORS.join(", ")}.
          </p>
          <ul className="list-inside list-disc space-y-1">
            <li>
              Project site: <a className="underline" href={SITE_URL}>{SITE_URL}</a>
            </li>
            <li>
              Training code: <a className="underline" href={REPO_URL}>{REPO_URL}</a> ({REPO_FACTS.value.stars} stars,{" "}
              {REPO_FACTS.value.forks} forks, fetched {REPO_FACTS.value.fetched}; commit{" "}
              <span className="font-mono">{REPO_FACTS.value.commit.slice(0, 7)}</span>). License: {REPO_FACTS.value.license}.
            </li>
            <li>
              Data tooling: <a className="underline" href={DATA_REPO_URL}>{DATA_REPO_URL}</a>
            </li>
            <li>
              Checkpoints: <a className="underline" href={HF_URL}>{HF_URL}</a> (not downloaded or run here)
            </li>
            <li>
              Bookmark: <a className="underline" href={BOOKMARK_URL}>{BOOKMARK_URL}</a>
            </li>
          </ul>
          <p className="text-xs text-muted-foreground">
            This app ships no code or figures from the repo or site. Charts are drawn from the published numbers below.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1 font-medium">Number</th>
                  <th className="py-1 font-medium">Value</th>
                  <th className="py-1 font-medium">Source</th>
                </tr>
              </thead>
              <tbody>
                <Row k="Converged law" v={`E=${m.E}, A=${m.A}, alpha=${m.alpha}, B=${m.B}, beta=${m.beta}`} src={MAIN_LAW.source} />
                <Row k="Decay parameters" v={`tau_D=${m.tauD}, tau_N=${m.tauN}`} src="Paper Sec. 3.2, after Eq. (9)" />
                <Row k="D_eff" v="sum_s M_s [min(e_s,1) + tau_D (1 - exp(-r_s/tau_D))]" src="Paper Eq. (6); App. E.3 Eq. (26)" />
                <Row k="N_eff" v="N_b [1 + tau_N (1 - exp(-r_N/tau_N))], N_b = min(N, K)" src="Paper Eq. (8); App. E.3 Eq. (33)" />
                <Row k="K(S_seen)" v="(alpha A / (q beta B))^(1/alpha) S_seen^(beta/alpha)" src="Paper Eq. (7); App. E.3 Eq. (32)" />
                <Row k="Compute" v={`C = F(N) T, F(N) = ${f.coeff.toExponential(2)} (N/1e8)^${f.q}`} src={FLOPS_FIT.source} />
                <Row k="Nominal-pass law" v={`E=${np.E}, A=${np.A}, alpha=${np.alpha}, B=${np.B}, beta=${np.beta}`} src={NOMINAL_PASS_LAW.source} />
                <Row
                  k="Fresh-data exponents"
                  v={FRESH_LAWS.value.map((l) => `${l.key}: a=${l.a} b=${l.b} gamma=${l.gamma} rho=${l.rho}`).join("; ")}
                  src={FRESH_LAWS.source}
                />
                <Row
                  k="Mixture"
                  v={SOURCES.value.map((s) => `${s.name} ${Math.round(s.weight * 100)}%`).join(", ")}
                  src={SOURCES.source}
                />
                <Row
                  k="Segments M_s (derived)"
                  v={SOURCES.value.map((s) => `${s.name} ${fmtCount(SEGMENTS.value[s.key])}`).join(", ")}
                  src={SEGMENTS.source}
                />
                <Row k="End of first BVD pass" v="T = 1.39e8 clip draws" src={T_BVD_PASS_END.source} />
                <Row k="Full-corpus run" v={`${FULL_RUN_UPDATES.value.toLocaleString("en-US")} updates x 1,024 clips`} src={FULL_RUN_UPDATES.source} />
                <Row k="Encoders" v={ENCODERS.value.map((e) => `${e.name} ${fmtCount(e.params)}`).join(", ")} src={ENCODERS.source} />
                <Row
                  k="Held-out accuracy"
                  v={`MAPE ${HELD_OUT.value.mapeAll}% all, ${HELD_OUT.value.mapeConverged}% converged, max ${HELD_OUT.value.mapeMax}%`}
                  src={HELD_OUT.source}
                />
                <Row k="Slope change" v={`${SLOPE_CHANGE.value.before} to ${SLOPE_CHANGE.value.after}`} src={SLOPE_CHANGE.source} />
                <Row k="Downstream r" v={DOWNSTREAM_R.value.map((d) => `${d.task.split(" ")[0]} ${d.r}`).join(", ")} src={DOWNSTREAM_R.source} />
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

export function Lab() {
  return (
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">Tech demo · scaling laws, computed in your browser</p>
        <h1 className="text-3xl font-bold tracking-tight">JEPA Scaling Lab</h1>
        <p className="max-w-3xl text-muted-foreground">
          LeVJEPA is a video JEPA: an encoder that learns by predicting in representation space, not pixels. A Yale-led
          team trained six sizes from 5.5M to 1.01B parameters on about 170,000 hours of video and fit scaling laws. Move
          the slider to see how each law splits extra compute between model size and data.
        </p>
      </header>
      <Headline />
      <Allocation />
      <LossExplorer />
      <WhyItMatters />
      <Sources />
      <footer className="border-t pt-4 text-xs text-muted-foreground">
        Single-user demo. All numbers from arXiv:2612.06223 v2. No secrets, no server calls, no inference.
      </footer>
    </main>
  );
}

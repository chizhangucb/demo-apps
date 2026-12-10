import { Calculator } from "@/components/lab/calculator";
import { HowItWorks } from "@/components/lab/how-it-works";
import { Replay, ReplayHeadline } from "@/components/lab/replay";
import { Sources } from "@/components/lab/sources";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:py-12">
      <header className="space-y-3">
        <div className="text-sm font-medium text-muted-foreground">MFlashKV Tier Lab</div>
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">
          Keep an AI agent&apos;s memory on SSDs, at GPU-memory speed
        </h1>
        <p className="max-w-3xl text-muted-foreground">
          Long agent sessions build up a huge KV cache, the model&apos;s short-term memory of the conversation.
          MiniMax&apos;s open-source MFlashKV lets GPU kernels read that cache from NVMe SSDs at $1.25/GB instead of
          GPU HBM at $220/GB. Set the load below and see where the memory fits and what it costs.
        </p>
        <nav className="flex flex-wrap gap-4 text-sm">
          <a href="#calculator" className="underline underline-offset-4">Calculator</a>
          <a href="#replay" className="underline underline-offset-4">Replay</a>
          <a href="#how" className="underline underline-offset-4">How it works</a>
          <a href="#sources" className="underline underline-offset-4">Sources</a>
        </nav>
      </header>

      <section className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Calculator />
        <ReplayHeadline />
      </section>

      <Replay />
      <HowItWorks />
      <Sources />

      <footer className="pb-8 text-xs text-muted-foreground">
        Independent demo. Numbers from the MFlashKV paper and announcement by MiniMax. Not affiliated with MiniMax.
      </footer>
    </main>
  );
}

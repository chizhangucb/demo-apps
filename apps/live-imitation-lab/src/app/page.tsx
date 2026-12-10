import { Lab } from "@/components/lab/lab";
import { HowItWorks, Results } from "@/components/lab/results";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6 sm:py-10">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Live Imitation Lab</h1>
        <p className="max-w-3xl text-sm text-muted-foreground sm:text-base">
          Teach a simulated arm to reach while a small policy trains live in your browser. The arm always runs the
          newest weights, and you take over whenever it goes wrong. A toy version of live imitation from Stanford
          (Chelsea Finn&apos;s lab).
        </p>
      </header>
      <Lab />
      <div className="grid gap-4 lg:grid-cols-2">
        <HowItWorks />
        <Results />
      </div>
    </main>
  );
}

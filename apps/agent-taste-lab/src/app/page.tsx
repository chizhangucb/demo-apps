import { TasteLab } from "@/components/taste-lab";
import { SourcePanel } from "@/components/source-panel";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-10 sm:px-6 sm:py-14">
      <header className="flex max-w-3xl flex-col gap-3">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Agent Taste Lab</p>
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Same component, two recipes. Feel the difference taste makes.</h1>
        <p className="text-pretty text-muted-foreground">
          Agents ship motion that runs but feels off: <code className="font-mono text-[0.9em]">ease-in</code> on an entrance, a menu that grows
          from its own center, a toast that restarts from zero. Emil Kowalski&apos;s{" "}
          <a className="underline underline-offset-4" href="https://github.com/emilkowalski/skills">
            skills
          </a>{" "}
          list those mistakes and the exact values that fix them. Each moment below plays both versions from the same markup.
        </p>
      </header>
      <TasteLab />
      <SourcePanel />
    </main>
  );
}

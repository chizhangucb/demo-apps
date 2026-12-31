import { AgentReplay } from "@/components/agent-replay";
import { Lab } from "@/components/lab";
import { Sources } from "@/components/sources";

export default function Home() {
  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Cookie Sort Sim</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          A simulated I2RT YAM arm picks cookies off a moving belt: chocolate goes in one box, vanilla in the other. Change how fast the belt runs, how close the
          cookies come and how far ahead the arm aims, and watch it catch or miss. A small version of the cookie factory example in Google DeepMind&apos;s
          Antigravity Robotics Plugin.
        </p>
      </header>
      <Lab />
      <AgentReplay />
      <Sources />
    </main>
  );
}

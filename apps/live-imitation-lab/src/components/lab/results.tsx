import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const SITE = "https://aneeshers.github.io/live-imitation/";
const PAPER = "https://aneeshers.github.io/live-imitation/assets/live_imitation.pdf";
const REPO = "https://github.com/Aneeshers/live-imitation";
const POST = "https://x.com/aneeshers/status/2130012198521167876";
const HGDAGGER = "https://arxiv.org/abs/1810.02890";

const NUMBERS: { value: string; label: string }[] = [
  { value: "88 to 100%", label: "success on seven of nine real bimanual tasks after 17 to 40 minutes of robot power-on" },
  { value: "63 to 69%", label: "success on the two hardest tasks within an hour" },
  { value: "2.9 to 6.5x", label: "less wall-clock time to reach the best baseline's final success (vs Online HG-DAgger, EXPO-FT, HIL-SERL, four tasks)" },
  { value: "+12 to 25 pts", label: "above the best baseline at the same online learning time" },
  { value: "6,800 to 7,700", label: "training examples per second on two GPUs" },
  { value: "11.8 ms", label: "median policy query time" },
  { value: "115 ms", label: "median age of the deployed weights when the person takes over" },
];

export function Results() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>The real results</CardTitle>
        <CardDescription>
          Published by the authors (project site and paper, read 2026-12-10). This page does not reproduce them.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {NUMBERS.map((n) => (
            <div key={n.value} className="rounded-lg border p-3">
              <div className="font-mono text-lg font-semibold tabular-nums">{n.value}</div>
              <div className="text-xs text-muted-foreground">{n.label}</div>
            </div>
          ))}
        </div>
        <p className="rounded-lg bg-muted p-3 text-sm">
          This sim is a toy recreation of the idea. The real method trains a diffusion policy on two GPUs and drives
          physical bimanual arms.
        </p>
        <p className="text-sm text-muted-foreground">
          Source:{" "}
          <a className="underline" href={SITE} target="_blank" rel="noreferrer">
            project site with videos
          </a>
          ,{" "}
          <a className="underline" href={PAPER} target="_blank" rel="noreferrer">
            paper (PDF)
          </a>
          ,{" "}
          <a className="underline" href={REPO} target="_blank" rel="noreferrer">
            code
          </a>{" "}
          and{" "}
          <a className="underline" href={POST} target="_blank" rel="noreferrer">
            announcement
          </a>
          . Their framing: measure wall-clock time from power-on, not online samples.
        </p>
      </CardContent>
    </Card>
  );
}

export function HowItWorks() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>How the loop works</CardTitle>
        <CardDescription>The same data rule as the paper, at toy scale.</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          <li>You demonstrate by dragging the arm. Each 30 Hz step records the state (joint angles, velocities, target) and your action (change in joint velocity).</li>
          <li>After 5 successful demos the normalization is fixed and a Web Worker starts training a 2 x 64 MLP without pause, posting new weights about every 30 ms.</li>
          <li>Once the loss drops below the threshold, every new episode starts under the policy, which always runs the newest weights.</li>
          <li>
            When it goes wrong you take over. Only the human steps of successful episodes are kept for training (
            <a className="underline" href={HGDAGGER} target="_blank" rel="noreferrer">
              HG-DAgger, Kelly et al., 2019
            </a>
            ), so finish every correction at the target.
          </li>
        </ol>
        <p className="mt-4 text-xs text-muted-foreground">
          Live imitation is by Aneesh Muppidi, Lars Ankile, John Hua Yao, Ajay Sridhar, Ji Woong Kim and Chelsea Finn
          (Stanford). Their repository has no license, so nothing here is copied from it: this is an independent,
          much simpler implementation of the published idea.
        </p>
      </CardContent>
    </Card>
  );
}

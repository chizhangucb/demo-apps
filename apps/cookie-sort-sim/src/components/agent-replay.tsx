"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const PROMPT = "Sort the cookies coming down the belt into two boxes by flavour, using the YAM arm in MuJoCo.";
const STEPS = [
  ["Read the arm model", "Load yam.xml from MuJoCo Menagerie: six joints, a parallel gripper, position actuators."],
  ["Build the scene", "Add a belt in reach of the arm, two boxes, and a pool of cookie bodies that are recycled."],
  ["Move the belt", "Each physics step, give cookies resting on the belt the belt speed."],
  ["Solve inverse kinematics", "Damped least squares on the grasp site, gripper pointing down."],
  ["Time the pick", "Aim at where the cookie will be, hover, descend, close, lift, carry to its box, release."],
  ["Test and tune", "Run headless with many aim values and keep one that sorts every cookie at the default speed."],
];

export function AgentReplay() {
  const [shown, setShown] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setShown((n) => Math.min(STEPS.length, n + 1)), 900);
    return () => clearInterval(timer);
  }, [running]);

  return (
    <section className="rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">How an agent would build this</h2>
        <span className="rounded bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">SCRIPTED replay, not a recording of Antigravity</span>
      </div>
      <p className="mt-2 text-sm">
        Prompt: <q>{PROMPT}</q>
      </p>
      <ol className="mt-3 flex list-decimal flex-col gap-1 pl-5 text-sm">
        {STEPS.slice(0, shown).map(([title, detail]) => (
          <li key={title}>
            <span className="font-medium">{title}.</span> <span className="text-muted-foreground">{detail}</span>
          </li>
        ))}
      </ol>
      <Button
        className="mt-3"
        variant="outline"
        onClick={() => {
          setShown(1);
          setRunning(true);
        }}
      >
        {shown ? "Replay again" : "Play the replay"}
      </Button>
      <p className="mt-3 text-xs text-muted-foreground">
        Google Antigravity is a desktop agent product and a real arm needs a real bench, so neither can run on Vercel. The steps above are written by us to
        describe how this demo was put together.
      </p>
    </section>
  );
}

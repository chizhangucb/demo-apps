"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { CookieSim, DEFAULTS, LIMITS, type LastPick, type Params, type Score } from "@/sim/sim";
import { loadEngine } from "./engine";
import { createView } from "./view";

type Readout = { score: Score; lastPick: LastPick | null; fps: number };

const CONTROLS: { key: keyof Params; label: string; show: (v: number) => string }[] = [
  { key: "speed", label: "Belt speed", show: (v) => `${(v * 100).toFixed(1)} cm/s` },
  { key: "spacing", label: "Cookie spacing", show: (v) => `${Math.round(v * 100)} cm` },
  { key: "aim", label: "Aim ahead", show: (v) => `${v.toFixed(2)} s` },
];

export function Lab() {
  const host = useRef<HTMLDivElement>(null);
  const simRef = useRef<CookieSim | null>(null);
  const playingRef = useRef(true);
  const [params, setParams] = useState<Params>(DEFAULTS);
  const paramsRef = useRef(params);
  const [playing, setPlaying] = useState(true);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [readout, setReadout] = useState<Readout>({ score: { sorted: 0, missed: 0, wrong: 0 }, lastPick: null, fps: 0 });

  useEffect(() => {
    let frame = 0;
    let cancelled = false;
    let cleanup = () => {};
    loadEngine()
      .then(({ mj, model }) => {
        if (cancelled || !host.current) return;
        const sim = new CookieSim(mj, model, paramsRef.current);
        const view = createView(mj, model, host.current);
        simRef.current = sim;
        setStatus("ready");
        let last = performance.now();
        let owed = 0;
        let frames = 0;
        let since = last;
        let fps = 0;
        const tick = (now: number) => {
          // A hidden tab stops the frames; do not try to catch up afterwards.
          if (playingRef.current) owed += Math.min(0.05, (now - last) / 1000);
          last = now;
          const whole = Math.floor(owed / 0.004) * 0.004;
          if (whole > 0) {
            sim.step(whole);
            owed -= whole;
          }
          view.draw(sim);
          frames++;
          if (now - since > 250) {
            fps = Math.round((frames * 1000) / (now - since));
            frames = 0;
            since = now;
            setReadout({ score: { ...sim.score }, lastPick: sim.lastPick, fps });
          }
          frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        cleanup = () => {
          view.dispose();
          sim.dispose();
          simRef.current = null;
        };
      })
      .catch((error) => {
        console.error(error);
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      cleanup();
    };
  }, []);

  const change = (patch: Partial<Params>) => {
    const next = { ...paramsRef.current, ...patch };
    paramsRef.current = next;
    setParams(next);
    if (simRef.current) simRef.current.params = next;
  };
  const toggle = () => {
    playingRef.current = !playingRef.current;
    setPlaying(playingRef.current);
  };
  const reset = () => {
    simRef.current?.reset();
    setReadout((r) => ({ ...r, score: { sorted: 0, missed: 0, wrong: 0 }, lastPick: null }));
  };

  const { score, lastPick, fps } = readout;

  return (
    <section className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="relative h-[60vh] min-h-80 overflow-hidden rounded-xl border bg-[#efe9df]">
        <div ref={host} className="absolute inset-0" />
        {status !== "ready" && (
          <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted-foreground">
            {status === "loading"
              ? "Loading MuJoCo and the arm model (about 15 MB the first time)..."
              : "The simulation could not load. It needs WebAssembly and WebGL. Reload to try again."}
          </p>
        )}
        <span className="absolute left-3 top-3 rounded bg-black/70 px-2 py-1 text-xs font-medium text-white">LIVE physics: MuJoCo in your browser</span>
        {status === "ready" && <span className="absolute bottom-2 right-3 text-xs tabular-nums text-muted-foreground">{fps} fps</span>}
      </div>

      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-3 gap-2 text-center">
          {(
            [
              ["Sorted", score.sorted, "text-green-700"],
              ["Missed", score.missed, "text-red-700"],
              ["Dropped", score.wrong, "text-amber-700"],
            ] as const
          ).map(([name, value, colour]) => (
            <div key={name} className="rounded-lg border p-2">
              <dt className="text-xs text-muted-foreground">{name}</dt>
              <dd className={`text-2xl font-semibold tabular-nums ${colour}`} data-testid={name.toLowerCase()}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <p className="min-h-10 text-sm" aria-live="polite">
          {lastPick
            ? lastPick.caught
              ? `Last pick: caught, ${lastPick.missCm.toFixed(1)} cm off centre.`
              : `Last pick: missed by ${lastPick.missCm.toFixed(1)} cm, the arm aimed too far ${lastPick.side}.`
            : "Waiting for the first cookie to reach the arm."}
        </p>

        {CONTROLS.map(({ key, label, show }) => (
          <div key={key} className="flex flex-col gap-2">
            <div className="flex justify-between text-sm">
              <span className="font-medium">{label}</span>
              <span className="tabular-nums text-muted-foreground">{show(params[key])}</span>
            </div>
            <Slider aria-label={label} {...LIMITS[key]} value={[params[key]]} onValueChange={([v]) => change({ [key]: v })} />
          </div>
        ))}
        <p className="text-xs text-muted-foreground">
          The arm needs a moment to get down to the belt, so it has to aim where the cookie will be. The orange ring shows where it is aiming.
        </p>

        <div className="flex flex-wrap gap-2">
          <Button onClick={toggle}>{playing ? "Pause" : "Play"}</Button>
          <Button variant="outline" onClick={reset}>
            Reset score
          </Button>
          <Button variant="outline" onClick={() => change({ aim: DEFAULTS.aim })}>
            Best aim
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          SIMPLIFIED grip: if the gripper closes within 2.8 cm of a cookie&apos;s centre, the cookie follows the gripper until released. Finger friction is
          not simulated, and the belt is a speed set on resting cookies.
        </p>
      </div>
    </section>
  );
}

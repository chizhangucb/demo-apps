"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DT, forwardKinematics, type Vec } from "@/lib/arm";
import { Playback } from "@/lib/playback";
import {
  LOSS_START,
  LabSession,
  NORM_DEMOS,
  type SessionLog,
  type Snapshot,
  type Who,
} from "@/lib/session";
import type { FromWorker, ToWorker } from "@/lib/trainer.worker";
import { WHO_COLOR, WHO_LABEL, drawScene, makeTransform, type ArmView, type PanelView } from "@/lib/view";
import { SuccessChart, Timeline } from "./timeline";

type Mode = { kind: "live" } | { kind: "playback"; pb: Playback; speed: number };

const EMPTY_PANEL: PanelView = {
  t: 0,
  snap: null,
  segments: [],
  episodes: [],
  firstDemoAt: null,
  firstAutoSuccessAt: null,
};

function fmt(v: number | undefined, digits = 0, unit = "") {
  if (v === undefined || !Number.isFinite(v)) return "...";
  return `${v.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits })}${unit}`;
}

export function Lab() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<LabSession | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const clockRef = useRef({ t0: 0, pausedAt: 0, pausedTotal: 0 });
  const inputRef = useRef({ pointer: false, space: false, button: false, hover: null as Vec | null });
  const trailRef = useRef<{ p: Vec; who: Who | null }[]>([]);
  const modeRef = useRef<Mode>({ kind: "live" });
  const pbClockRef = useRef(0);
  const [mode, setMode] = useState<Mode>({ kind: "live" });
  const [panel, setPanel] = useState<PanelView>(EMPTY_PANEL);
  const [takeover, setTakeover] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);

  const liveNow = useCallback(() => {
    const c = clockRef.current;
    return performance.now() - c.t0 - c.pausedTotal;
  }, []);

  const startLive = useCallback(() => {
    workerRef.current?.terminate();
    const worker = new Worker(new URL("../../lib/trainer.worker.ts", import.meta.url), {
      type: "module",
    });
    const send = (m: ToWorker, transfer: Transferable[] = []) => worker.postMessage(m, transfer);
    const session = new LabSession(Math.floor(Math.random() * 1e9), {
      onNorm: (norm) => send({ type: "norm", norm }),
      onData: (X, Y) => send({ type: "data", X, Y }, [X.buffer, Y.buffer]),
    });
    worker.onmessage = (e: MessageEvent<FromWorker>) => {
      const m = e.data;
      // convert the worker's epoch timestamp to the session clock
      const producedAt = m.producedAt - Date.now() + liveNow();
      session.setWeights({ params: m.params, version: m.version, producedAt });
      session.setTrainStats({ loss: m.loss, ups: m.ups, examplesPerSec: m.examplesPerSec, size: m.size });
    };
    workerRef.current = worker;
    sessionRef.current = session;
    clockRef.current = { t0: performance.now(), pausedAt: 0, pausedTotal: 0 };
    trailRef.current = [];
  }, [liveNow]);

  // main loop
  useEffect(() => {
    startLive();
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let lastPanel = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      const dt = Math.min(now - last, 200);
      last = now;
      const m = modeRef.current;
      let arm: ArmView;
      let pv: (() => PanelView) | null = null;
      if (m.kind === "live") {
        const s = sessionRef.current!;
        acc += dt;
        let steps = 0;
        while (acc >= DT * 1000 && steps < 6) {
          acc -= DT * 1000;
          steps += 1;
          const inp = inputRef.current;
          const active = inp.pointer || inp.space || inp.button;
          const hand = active ? (inp.hover ?? s.tip()) : null;
          s.step({ active, hand }, liveNow());
          trailRef.current.push({ p: s.tip(), who: s.who });
        }
        if (steps === 6) acc = 0;
        arm = { q1: s.arm.q1, q2: s.arm.q2, target: s.target, hand: s.hand, who: s.who };
        pv = () => ({
          t: s.t,
          snap: s.snapshot(),
          segments: s.log.segments.map((x) => ({ ...x })),
          episodes: [...s.log.episodes],
          firstDemoAt: s.log.firstDemoAt,
          firstAutoSuccessAt: s.log.firstAutoSuccessAt,
        });
      } else {
        pbClockRef.current = Math.min(pbClockRef.current + dt * m.speed, m.pb.duration);
        const t = pbClockRef.current;
        arm = m.pb.arm(t);
        const tip = forwardKinematics(arm.q1, arm.q2).tip;
        trailRef.current.push({ p: tip, who: arm.who });
        pv = () => m.pb.panel(t);
      }
      if (trailRef.current.length > 45) trailRef.current.splice(0, trailRef.current.length - 45);

      const c = canvasRef.current;
      if (c) {
        const ctx = c.getContext("2d")!;
        const dpr = window.devicePixelRatio || 1;
        const w = c.clientWidth;
        const h = c.clientHeight;
        if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
          c.width = Math.round(w * dpr);
          c.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const dark = document.documentElement.classList.contains("dark");
        drawScene(ctx, w, h, arm, trailRef.current, dark);
      }
      if (now - lastPanel > 160 && pv) {
        lastPanel = now;
        setPanel(pv());
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      workerRef.current?.terminate();
    };
  }, [startLive, liveNow]);

  // keyboard: hold Space to take over
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (!e.repeat) {
        inputRef.current.space = true;
        setTakeover(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      inputRef.current.space = false;
      setTakeover(inputRef.current.button);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // automation hook used by the recording script (scripts/record.ts)
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__lab = {
      state: () => {
        const s = sessionRef.current!;
        return {
          t: s.t,
          phase: s.phase,
          mode: s.mode,
          target: s.target,
          tip: s.tip(),
          episodes: s.log.episodes.length,
          lastEpisode: s.log.episodes[s.log.episodes.length - 1] ?? null,
          snap: s.snapshot(),
        };
      },
      worldToClient: (x: number, y: number) => {
        const c = canvasRef.current!;
        const r = c.getBoundingClientRect();
        const p = makeTransform(r.width, r.height).toScreen({ x, y });
        return { x: r.left + p.x, y: r.top + p.y };
      },
      exportSession: (): SessionLog => sessionRef.current!.log,
    };
    return () => {
      delete w.__lab;
    };
  }, []);

  const pointerWorld = (e: React.PointerEvent<HTMLCanvasElement>): Vec => {
    const r = e.currentTarget.getBoundingClientRect();
    return makeTransform(r.width, r.height).toWorld(e.clientX - r.left, e.clientY - r.top);
  };

  const setLive = () => {
    const c = clockRef.current;
    if (c.pausedAt) {
      c.pausedTotal += performance.now() - c.pausedAt;
      c.pausedAt = 0;
    }
    workerRef.current?.postMessage({ type: "pause", paused: false } satisfies ToWorker);
    trailRef.current = [];
    modeRef.current = { kind: "live" };
    setMode(modeRef.current);
  };

  const watchSample = async () => {
    setLoadingSample(true);
    try {
      const res = await fetch("/sample-session.json");
      const log = (await res.json()) as SessionLog;
      clockRef.current.pausedAt = performance.now();
      workerRef.current?.postMessage({ type: "pause", paused: true } satisfies ToWorker);
      pbClockRef.current = 0;
      trailRef.current = [];
      modeRef.current = { kind: "playback", pb: new Playback(log), speed: 4 };
      setMode(modeRef.current);
    } finally {
      setLoadingSample(false);
    }
  };

  const setSpeed = (speed: number) => {
    const m = modeRef.current;
    if (m.kind !== "playback") return;
    modeRef.current = { ...m, speed };
    setMode(modeRef.current);
  };

  const live = mode.kind === "live";
  const snap: Snapshot | null = panel.snap;
  const demos = snap?.demos ?? 0;
  const policyMode = snap?.mode === "policy";
  const timeToAuto =
    panel.firstDemoAt !== null && panel.firstAutoSuccessAt !== null
      ? (panel.firstAutoSuccessAt - panel.firstDemoAt) / 1000
      : null;

  let coach: string;
  if (!live) coach = "Sample session recorded from this app: scripted demos, then the policy with a few takeovers.";
  else if (policyMode)
    coach = "The policy now starts every episode with the newest weights. Hold Space (or drag) to take over when it goes wrong.";
  else if (snap?.normFixed)
    coach = `Normalization fixed. Keep demonstrating; the policy takes over once the loss is below ${LOSS_START}.`;
  else coach = "Drag the arm tip to the target. 3 to 10 demos to start.";

  const autoEps = panel.episodes.filter((e) => e.start === "policy");
  const autoOk = autoEps.filter((e) => e.success && !e.tookOver).length;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="gap-3">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>Teach the arm</CardTitle>
            {live ? (
              <Badge variant="secondary">Live</Badge>
            ) : (
              <Badge className="bg-amber-500 text-white">Sample session replay</Badge>
            )}
            <Badge
              variant="outline"
              style={{ borderColor: policyMode ? WHO_COLOR.policy : WHO_COLOR.demo }}
              data-testid="mode-badge"
            >
              {policyMode ? "Policy starts episodes" : `Demos ${Math.min(demos, NORM_DEMOS)}/${NORM_DEMOS}`}
            </Badge>
          </div>
          <CardDescription data-testid="coach">{coach}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div ref={wrapRef} className="relative">
            <canvas
              ref={canvasRef}
              data-testid="arm-canvas"
              className="aspect-[5/3] w-full touch-none select-none rounded-lg border"
              onPointerDown={(e) => {
                if (!live) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                inputRef.current.pointer = true;
                inputRef.current.hover = pointerWorld(e);
              }}
              onPointerMove={(e) => {
                inputRef.current.hover = pointerWorld(e);
              }}
              onPointerUp={() => {
                inputRef.current.pointer = false;
              }}
              onPointerCancel={() => {
                inputRef.current.pointer = false;
              }}
            />
            {takeover && live && (
              <div className="pointer-events-none absolute top-2 left-2 rounded-md bg-amber-500 px-2 py-1 text-xs font-medium text-white">
                Taking over
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="lg"
              className="touch-none bg-amber-500 text-white hover:bg-amber-600"
              disabled={!live}
              onPointerDown={() => {
                inputRef.current.button = true;
                setTakeover(true);
              }}
              onPointerUp={() => {
                inputRef.current.button = false;
                setTakeover(inputRef.current.space);
              }}
              onPointerLeave={() => {
                inputRef.current.button = false;
                setTakeover(inputRef.current.space);
              }}
            >
              Hold to take over
            </Button>
            {live ? (
              <Button variant="outline" size="lg" onClick={watchSample} disabled={loadingSample}>
                {loadingSample ? "Loading..." : "Watch a sample session"}
              </Button>
            ) : (
              <>
                <Button variant="outline" size="lg" onClick={setLive}>
                  Back to my session
                </Button>
                {[1, 4, 8].map((sp) => (
                  <Button
                    key={sp}
                    variant={mode.speed === sp ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => setSpeed(sp)}
                  >
                    {sp}x
                  </Button>
                ))}
              </>
            )}
            {live && (
              <Button variant="ghost" size="lg" onClick={() => startLive()}>
                Start over
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Desktop: press on the canvas and drag; the tip follows your pointer. When the policy is driving, hold
            Space and move the mouse, or drag on the canvas, to take over. Touch: drag on the canvas.
          </p>
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader>
          <CardTitle>Learner</CardTitle>
          <CardDescription>Small MLP training in a Web Worker on human steps from successful episodes.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm" data-testid="status">
            <dt className="text-muted-foreground">Updates/s</dt>
            <dd className="text-right font-mono tabular-nums">{fmt(snap?.ups)}</dd>
            <dt className="text-muted-foreground">Examples/s</dt>
            <dd className="text-right font-mono tabular-nums">{fmt(snap?.eps)}</dd>
            <dt className="text-muted-foreground">Loss (norm. MSE)</dt>
            <dd className="text-right font-mono tabular-nums">{fmt(snap?.loss, 3)}</dd>
            <dt className="text-muted-foreground">Weights age</dt>
            <dd className="text-right font-mono tabular-nums">{policyMode ? fmt(snap?.ageMs, 0, " ms") : "..."}</dd>
            <dt className="text-muted-foreground">Weights version</dt>
            <dd className="text-right font-mono tabular-nums">{fmt(snap?.version)}</dd>
            <dt className="text-muted-foreground">Policy query</dt>
            <dd className="text-right font-mono tabular-nums">{!policyMode ? "..." : (snap?.queryMs ?? 0) < 0.1 ? "< 0.1 ms" : fmt(snap?.queryMs, 1, " ms")}</dd>
            <dt className="text-muted-foreground">Training steps</dt>
            <dd className="text-right font-mono tabular-nums">{fmt(snap?.size)}</dd>
            <dt className="text-muted-foreground">Age at takeover</dt>
            <dd className="text-right font-mono tabular-nums">{fmt(snap?.takeoverAgeMs, 0, " ms")}</dd>
          </dl>
          <div className="mt-4 space-y-1 border-t pt-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Successful demos</span>
              <span className="font-mono tabular-nums">{demos}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Autonomous successes</span>
              <span className="font-mono tabular-nums">
                {autoOk}/{autoEps.length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">First demo to first autonomous success</span>
              <span className="font-mono whitespace-nowrap tabular-nums" data-testid="time-to-auto">
                {timeToAuto === null ? "..." : `${timeToAuto.toFixed(1)} s`}
              </span>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Normalization is fixed after {NORM_DEMOS} successful demos here (the paper uses 10 on real robots). The
            policy starts episodes once the loss is below {LOSS_START}.
          </p>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Session timeline</CardTitle>
          <CardDescription>Who moved the arm, second by second, and how often the policy succeeds on its own.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Timeline segments={panel.segments} t={panel.t} />
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="font-medium">Autonomous success rate, last 6 policy episodes</span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full" style={{ background: WHO_COLOR.policy }} /> solved alone
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full" style={{ background: WHO_COLOR.takeover }} /> solved with{" "}
                {WHO_LABEL.takeover.toLowerCase()}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-red-500" /> failed
              </span>
            </div>
            <SuccessChart episodes={panel.episodes} t={panel.t} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

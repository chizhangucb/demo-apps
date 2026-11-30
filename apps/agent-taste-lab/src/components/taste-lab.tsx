"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Stage, type Side, type StageState } from "@/components/stage";
import { ReviewPanel } from "@/components/review-panel";
import { Inline } from "@/components/inline";
import { MOMENTS, getMoment, type MomentId } from "@/lib/moments";
import { scopeRecipe } from "@/lib/recipe";

const SLOW = 4;

export function TasteLab() {
  const [momentId, setMomentId] = useState<MomentId>("modal");
  const [slow, setSlow] = useState(false);
  const [reduce, setReduce] = useState(false);
  const [state, setState] = useState<StageState>({ open: false, toasts: [], listKey: 0, pressed: false });
  const timers = useRef<number[]>([]);
  const nextToast = useRef(0);
  const moment = getMoment(momentId)!;
  const factor = slow ? SLOW : 1;

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);
  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  const addToast = useCallback(() => {
    const n = nextToast.current++;
    setState((s) => ({ ...s, toasts: [...s.toasts, { id: n, n }].slice(-5) }));
  }, []);

  const replay = useCallback(
    (id: MomentId = momentId) => {
      clearTimers();
      if (id === "modal" || id === "dropdown") {
        setState((s) => ({ ...s, open: false }));
        later(() => setState((s) => ({ ...s, open: true })), 450 * factor);
      } else if (id === "toast") {
        setState((s) => ({ ...s, toasts: [] }));
        [150, 330, 510].forEach((ms) => later(addToast, ms * factor));
      } else if (id === "list") {
        setState((s) => ({ ...s, listKey: s.listKey + 1 }));
      } else {
        later(() => setState((s) => ({ ...s, pressed: true })), 150 * factor);
        later(() => setState((s) => ({ ...s, pressed: false })), 750 * factor);
      }
    },
    [momentId, factor, later, addToast],
  );

  // First load starts playing on its own; every moment switch replays from the tab handler.
  useEffect(() => {
    const t = window.setTimeout(() => replay("modal"), 300);
    return () => {
      window.clearTimeout(t);
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (id: MomentId) => {
    setMomentId(id);
    replay(id);
  };

  const css = useMemo(
    () =>
      (["default", "skills"] as Side[])
        .map((side) =>
          scopeRecipe(side === "default" ? moment.defaultCss : moment.skillsCss, `.stage[data-side="${side}"][data-moment="${moment.id}"]`, side, {
            slow: factor,
            reduce,
          }),
        )
        .join("\n"),
    [moment, factor, reduce],
  );

  const actions = {
    toggle: () => setState((s) => ({ ...s, open: !s.open })),
    close: () => setState((s) => ({ ...s, open: false })),
    addToast,
  };
  const toggleable = momentId === "modal" || momentId === "dropdown";

  return (
    <div className="flex flex-col gap-8">
      <style>{css}</style>

      <section className="flex flex-col gap-4">
        <Tabs value={momentId} onValueChange={(v) => pick(v as MomentId)}>
          <TabsList className="h-9 w-full max-w-full overflow-x-auto sm:w-fit">
            {MOMENTS.map((m) => (
              <TabsTrigger key={m.id} value={m.id} className="px-3">
                {m.title}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button size="sm" onClick={() => replay()}>
            <RotateCcw /> Replay
          </Button>
          {toggleable && (
            <Button size="sm" variant="outline" onClick={actions.toggle}>
              {state.open ? <Pause /> : <Play />} {state.open ? "Close" : "Open"} both
            </Button>
          )}
          {momentId === "toast" && (
            <Button size="sm" variant="outline" onClick={addToast}>
              <Plus /> Add toast
            </Button>
          )}
          <div className="flex items-center gap-2">
            <Switch id="slow" checked={slow} onCheckedChange={setSlow} />
            <Label htmlFor="slow">Slow motion (4x)</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="reduce" checked={reduce} onCheckedChange={setReduce} />
            <Label htmlFor="reduce">Preview reduced motion</Label>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{moment.watch}</p>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <SideColumn
          side="default"
          title="Default agent"
          note="Typical agent output, reconstructed from the mistakes Emil's skill flags. Not a recorded agent run."
          css={moment.defaultCss}
        >
          <Stage moment={momentId} side="default" state={state} actions={actions} />
        </SideColumn>
        <SideColumn side="skills" title="With Emil's skills" note="Follows the values in review-animations and its STANDARDS.md." css={moment.skillsCss}>
          <Stage moment={momentId} side="skills" state={state} actions={actions} />
        </SideColumn>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold tracking-tight">What changed, and why</h2>
          <span className="text-xs text-muted-foreground">{moment.fixes.length} fixes, each cited to the skill</span>
        </div>
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Before</TableHead>
                <TableHead>After</TableHead>
                <TableHead>Why</TableHead>
                <TableHead>Rule</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {moment.fixes.map((f) => (
                <TableRow key={f.before}>
                  <TableCell className="align-top whitespace-normal">
                    <code className="font-mono text-xs text-red-700">{f.before}</code>
                  </TableCell>
                  <TableCell className="align-top whitespace-normal">
                    <code className="font-mono text-xs text-emerald-700">{f.after}</code>
                  </TableCell>
                  <TableCell className="min-w-56 align-top text-sm whitespace-normal">
                    <Inline text={f.why} />
                  </TableCell>
                  <TableCell className="min-w-40 align-top text-xs whitespace-normal text-muted-foreground">{f.rule}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <ReviewPanel moment={moment} />
    </div>
  );
}

function SideColumn({ side, title, note, css, children }: { side: Side; title: string; note: string; css: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-2">
        <Badge variant={side === "skills" ? "default" : "outline"}>{side === "skills" ? "After" : "Before"}</Badge>
        <h3 className="font-semibold">{title}</h3>
      </div>
      <p className="-mt-1 text-xs text-muted-foreground">{note}</p>
      {children}
      <pre className="max-h-64 overflow-auto rounded-xl border bg-muted/50 p-3 font-mono text-[11.5px] leading-relaxed">
        <code>{css}</code>
      </pre>
    </div>
  );
}

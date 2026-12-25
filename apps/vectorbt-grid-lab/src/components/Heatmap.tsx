import { useEffect, useRef } from "react";
import { FAST_MAX, FAST_MIN, SLOW_MAX, SLOW_MIN, pairKey, type SweepResult } from "@/lib/sweep";
import { color, metricValue, type Metric } from "@/lib/colors";

const CW = 16;
const CH = 5;
const ML = 36;
const MB = 30;
const MT = 6;
const COLS = FAST_MAX - FAST_MIN + 1;
const ROWS = SLOW_MAX - SLOW_MIN + 1;
const W = ML + COLS * CW + 4;
const H = MT + ROWS * CH + MB;

export interface Pick {
  fast: number;
  slow: number;
}

interface Props {
  result: SweepResult;
  metric: Metric;
  maxAbs: number;
  selected: Pick;
  best: Pick;
  hover: Pick | null;
  onSelect: (p: Pick) => void;
  onHover: (p: Pick | null) => void;
}

const cellX = (f: number) => ML + (f - FAST_MIN) * CW;
const cellY = (s: number) => MT + (s - SLOW_MIN) * CH;

export function Heatmap({ result, metric, maxAbs, selected, best, hover, onSelect, onHover }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current!;
    const dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr;
    cv.height = H * dpr;
    const g = cv.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    for (const c of result.cells) {
      g.fillStyle = color(metricValue(c, metric, result.buyHold), maxAbs);
      g.fillRect(cellX(c.fast), cellY(c.slow), CW, CH);
    }
    g.font = "10px ui-monospace, Menlo, monospace";
    g.fillStyle = "#5b6470";
    g.textAlign = "center";
    for (let f = 5; f <= FAST_MAX; f += 5) g.fillText(String(f), cellX(f) + CW / 2, H - 17);
    g.fillText("fast window", ML + (COLS * CW) / 2, H - 0);
    g.textAlign = "right";
    for (let s = 10; s <= SLOW_MAX; s += 10) g.fillText(String(s), ML - 4, cellY(s) + CH);
    const box = (p: Pick, stroke: string, lw: number) => {
      g.strokeStyle = stroke;
      g.lineWidth = lw;
      g.strokeRect(cellX(p.fast) - 1, cellY(p.slow) - 1, CW + 2, CH + 2);
    };
    box(best, "#1b2430", 1);
    if (hover) box(hover, "#8a94a3", 1.5);
    box(selected, "#0f766e", 2.5);
  }, [result, metric, maxAbs, selected, best, hover]);

  const locate = (e: React.MouseEvent<HTMLCanvasElement>): Pick | null => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    const fast = FAST_MIN + Math.floor((x - ML) / CW);
    const slow = SLOW_MIN + Math.floor((y - MT) / CH);
    if (fast < FAST_MIN || fast > FAST_MAX || slow < SLOW_MIN || slow > SLOW_MAX) return null;
    return result.byKey.has(pairKey(fast, slow)) ? { fast, slow } : null;
  };

  const onKey = (e: React.KeyboardEvent) => {
    let { fast, slow } = selected;
    if (e.key === "ArrowRight") fast++;
    else if (e.key === "ArrowLeft") fast--;
    else if (e.key === "ArrowDown") slow++;
    else if (e.key === "ArrowUp") slow--;
    else return;
    e.preventDefault();
    if (result.byKey.has(pairKey(fast, slow))) onSelect({ fast, slow });
  };

  return (
    <canvas
      ref={ref}
      tabIndex={0}
      role="img"
      aria-label="Heatmap of strategy results for every fast and slow moving average window pair. Use arrow keys to move the selection."
      data-testid="heatmap"
      className="block w-full cursor-crosshair rounded-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-primary"
      style={{ aspectRatio: `${W} / ${H}` }}
      onClick={(e) => {
        const p = locate(e);
        if (p) onSelect(p);
      }}
      onMouseMove={(e) => onHover(locate(e))}
      onMouseLeave={() => onHover(null)}
      onKeyDown={onKey}
    />
  );
}

import { weightPct } from "@/lib/format";
import { NAMES, chosenWeights } from "@/lib/selection";
import type { Result } from "@/lib/types";

export function WeightsChart({ r, stale }: { r: Result; stale: boolean }) {
  const rows = chosenWeights(r);
  const max = Math.max(...rows.map((x) => x.w), 0.01);
  return (
    <ul className={`space-y-2 transition-opacity ${stale ? "opacity-40" : ""}`} aria-label="Chosen portfolio weights">
      {rows.map(({ ticker, w }) => (
        <li key={ticker} className="grid grid-cols-[3.4rem_1fr_3.6rem] items-center gap-2" title={NAMES[ticker]}>
          <span className="figures text-[13px] font-medium">{ticker}</span>
          <span className="h-5 bg-desk">
            <span className="block h-full bg-pick" style={{ width: `${(w / max) * 100}%` }} />
          </span>
          <span className="figures text-right text-[13px]">{weightPct(w)}</span>
        </li>
      ))}
    </ul>
  );
}

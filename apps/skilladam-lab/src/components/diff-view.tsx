import type { DiffLine } from "@/lib/types";

/** Exact lines changed. Unchanged lines are shown dimmed, with a few around each change. */
export function DiffView({ diff, empty = "No edit this round." }: { diff: DiffLine[]; empty?: string }) {
  if (!diff.some((d) => d.kind !== "same")) return <p className="text-sm text-dim">{empty}</p>;
  const keep = diff.map((d, i) => d.kind !== "same" || diff.slice(Math.max(0, i - 1), i + 2).some((x) => x.kind !== "same"));
  const rows: React.ReactNode[] = [];
  diff.forEach((d, i) => {
    if (!keep[i]) {
      if (i === 0 || keep[i - 1]) rows.push(<div key={`g${i}`} className="px-2 text-dim">...</div>);
      return;
    }
    const cls = d.kind === "add" ? "bg-add" : d.kind === "del" ? "bg-del" : "text-dim";
    rows.push(
      <div key={i} className={`flex gap-2 px-2 ${cls}`}>
        <span className="w-6 shrink-0 text-right text-dim select-none">{d.kind === "add" ? d.newNo : d.oldNo}</span>
        <span className="w-3 shrink-0 select-none">{d.kind === "add" ? "+" : d.kind === "del" ? "-" : " "}</span>
        <span className="whitespace-pre-wrap break-words">{d.text}</span>
      </div>,
    );
  });
  return <div className="scrawl overflow-x-auto rounded-sm border border-rule bg-sheet py-1 text-[12.5px] leading-5">{rows}</div>;
}

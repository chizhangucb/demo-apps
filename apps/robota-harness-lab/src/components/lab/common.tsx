import type { Source } from "@/lib/data";

export const COLORS = {
  none: "bg-zinc-400 dark:bg-zinc-500",
  pre: "bg-sky-500",
  harness: "bg-emerald-500",
} as const;

export const TEXT = {
  none: "text-zinc-500",
  pre: "text-sky-600 dark:text-sky-400",
  harness: "text-emerald-600 dark:text-emerald-400",
} as const;

export function Cite({ source }: { source: Source }) {
  return (
    <a href={source.href} target="_blank" rel="noreferrer" className="text-xs text-muted-foreground underline decoration-dotted underline-offset-2 hover:text-foreground">
      {source.label}
    </a>
  );
}

export function Section({ id, kicker, title, children }: { id: string; kicker: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 space-y-4 py-10">
      <div>
        <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">{kicker}</p>
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      </div>
      {children}
    </section>
  );
}

export function Bar({ value, max, color, label, right }: { value: number; max: number; color: string; label: string; right: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="font-mono tabular-nums">{right}</span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full transition-[width] duration-700 ${color}`} style={{ width: `${Math.max(0.5, (value / max) * 100)}%` }} />
      </div>
    </div>
  );
}

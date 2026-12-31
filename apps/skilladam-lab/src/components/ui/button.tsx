import * as React from "react";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "solid" | "ghost" };

/** A small shadcn-style button: one component, two variants. */
export function Button({ variant = "solid", className = "", ...props }: Props) {
  const base = "inline-flex items-center justify-center gap-1.5 rounded-sm border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pencil disabled:cursor-not-allowed disabled:opacity-40";
  const look = variant === "solid" ? "border-ink bg-ink text-sheet hover:bg-pencil hover:border-pencil" : "border-rule bg-sheet text-ink hover:border-ink";
  return <button className={`${base} ${look} ${className}`} {...props} />;
}

export function Badge({ tone, children }: { tone: "scripted" | "live" | "off"; children: React.ReactNode }) {
  const t = tone === "live" ? "border-green text-green" : tone === "scripted" ? "border-pencil text-pencil" : "border-dim text-dim";
  return <span className={`num inline-block rounded-sm border px-1.5 py-0.5 text-[11px] font-semibold tracking-wider ${t}`}>{children}</span>;
}

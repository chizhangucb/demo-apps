import type { Row, Unit } from "./types";

/** USD millions with one decimal, negatives in parentheses; per-share and share counts keep their own units. */
export function formatValue(v: number | null | undefined, unit: Unit): string {
  if (v === null || v === undefined) return "";
  const body = (n: number, digits: number) =>
    Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const wrap = (s: string) => (v < 0 ? `(${s})` : s);
  if (unit === "per_share") return wrap(body(v, 2));
  if (unit === "shares") return wrap(body(v / 1e6, 1));
  return wrap(body(v / 1e6, 1));
}

export function unitNote(unit: Unit): string {
  return unit === "per_share" ? "USD per share" : unit === "shares" ? "millions of shares" : "USD millions";
}

/** Compact billions for chart labels: 478.8B, or 1.2T. */
export function formatBillions(v: number | null): string {
  if (v === null) return "n/a";
  const abs = Math.abs(v);
  const s = abs >= 1e12 ? `${(abs / 1e12).toFixed(2)}T` : `${(abs / 1e9).toFixed(1)}B`;
  return v < 0 ? `-${s}` : s;
}

export function formatPercent(v: number | null): string {
  return v === null ? "n/a" : `${(v * 100).toFixed(1)}%`;
}

export function periodLabel(end: string): string {
  const d = new Date(`${end}T00:00:00Z`);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export function indentOf(row: Row): number {
  return Math.max(0, Math.min(row.level - 1, 5));
}

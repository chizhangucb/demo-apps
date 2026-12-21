import { formatValue, indentOf, periodLabel, unitNote } from "@/lib/format";
import type { Statement } from "@/lib/types";

export function StatementTable({ statement, title }: { statement: Statement; title: string }) {
  if (!statement.rows.length) {
    return <p className="py-6 text-muted">This filing has no parsable {title.toLowerCase()}.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-[15px]">
        <caption className="sr-only">{title}, USD millions unless noted</caption>
        <thead>
          <tr className="border-b-2 border-ink text-left">
            <th scope="col" className="py-2 pr-4 font-semibold">
              {title} <span className="font-normal text-muted">(USD millions)</span>
            </th>
            {statement.periods.map((p) => (
              <th key={p.key} scope="col" className="figures whitespace-nowrap px-3 py-2 text-right text-[13px] font-semibold">
                {periodLabel(p.end)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {statement.rows.map((row, i) => (
            <tr key={`${row.concept}-${i}`} className={row.abstract ? "" : "border-b border-rule/70 hover:bg-ledger-soft/40"}>
              <th
                scope="row"
                className={`py-1.5 pr-4 text-left ${row.abstract ? "pt-4 font-semibold text-muted" : "font-normal"}`}
                style={{ paddingLeft: `${indentOf(row) * 14}px` }}
              >
                {row.label}
                {!row.abstract && row.unit !== "usd" && <span className="ml-2 text-xs text-muted">{unitNote(row.unit)}</span>}
              </th>
              {statement.periods.map((p) => (
                <td key={p.key} className="figures px-3 py-1.5 text-right text-[14px]">
                  {formatValue(row.values[p.key], row.unit)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import type { DiffLine, EditOp, Lines } from "./types";

/** Exact line diff by longest common subsequence. */
export function diffLines(a: Lines, b: Lines): DiffLine[] {
  const n = a.length;
  const m = b.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ kind: "same", text: a[i], oldNo: i + 1, newNo: j + 1 });
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      out.push({ kind: "del", text: a[i], oldNo: i + 1 });
      i++;
    } else {
      out.push({ kind: "add", text: b[j], newNo: j + 1 });
      j++;
    }
  }
  while (i < n) out.push({ kind: "del", text: a[i], oldNo: ++i });
  while (j < m) out.push({ kind: "add", text: b[j], newNo: ++j });
  return out;
}

/** Added plus removed lines: the size of an edit. */
export function changedLines(a: Lines, b: Lines): number {
  return diffLines(a, b).filter((d) => d.kind !== "same").length;
}

/** Apply edits from the last position to the first so earlier indexes stay valid. */
export function applyOps(lines: Lines, ops: EditOp[]): Lines {
  const out = [...lines];
  for (const op of [...ops].sort((x, y) => y.at - x.at)) out.splice(Math.max(0, Math.min(op.at, out.length)), Math.max(0, op.remove), ...op.insert);
  return out;
}

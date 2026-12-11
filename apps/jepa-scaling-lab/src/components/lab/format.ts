export function fmtMult(x: number): string {
  if (x >= 100) return `${Math.round(x).toLocaleString("en-US")}x`;
  if (x >= 10) return `${x.toFixed(1)}x`;
  return `${x.toFixed(2)}x`;
}

export function fmtCount(x: number): string {
  if (x >= 1e9) return `${(x / 1e9).toFixed(2)}B`;
  if (x >= 1e6) return `${(x / 1e6).toFixed(1)}M`;
  if (x >= 1e3) return `${(x / 1e3).toFixed(1)}K`;
  return x.toFixed(0);
}

export function fmtSci(x: number, digits = 2): string {
  const [m, e] = x.toExponential(digits).split("e");
  return `${m} x 10^${Number(e)}`;
}

export function fmtTick(x: number): string {
  if (x >= 1000) return Math.round(x).toLocaleString("en-US");
  if (x >= 1) return `${Number(x.toPrecision(2))}`;
  return x.toPrecision(2);
}

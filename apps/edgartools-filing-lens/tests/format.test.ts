import { expect, test } from "bun:test";
import sample from "../data/sample/AAPL.json";
import { formatBillions, formatPercent, formatValue, periodLabel } from "../src/lib/format";
import type { Lens } from "../src/lib/types";

const s = sample as unknown as Lens;

test("USD values show in millions with parentheses for negatives", () => {
  expect(formatValue(478_834_000_000, "usd")).toBe("478,834.0");
  expect(formatValue(-321_000_000, "usd")).toBe("(321.0)");
  expect(formatValue(null, "usd")).toBe("");
});

test("per share and share counts keep their own units", () => {
  expect(formatValue(8.98, "per_share")).toBe("8.98");
  expect(formatValue(14_720_306_000, "shares")).toBe("14,720.3");
});

test("chart labels", () => {
  expect(formatBillions(478_834_000_000)).toBe("478.8B");
  expect(formatBillions(2_100_000_000_000)).toBe("2.10T");
  expect(formatBillions(null)).toBe("n/a");
  expect(formatPercent(0.276)).toBe("27.6%");
  expect(periodLabel("2026-09-26")).toBe("Sep 26, 2026");
});

test("the trend's latest year equals the income statement table for the sample", () => {
  const inc = s.statements.income;
  const key = inc.periods[0].key;
  const revenue = inc.rows.find((r) => r.label === "Net sales")!.values[key];
  const income = inc.rows.find((r) => r.label === "Net income")!.values[key];
  const last = s.trend!.years.at(-1)!;
  expect(last.revenue).toBe(revenue);
  expect(last.net_income).toBe(income);
  expect(s.trend!.years).toHaveLength(5);
});

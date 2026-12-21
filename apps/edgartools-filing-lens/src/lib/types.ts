export type Unit = "usd" | "per_share" | "shares";

export type Period = { key: string; end: string };

export type Row = {
  concept: string;
  label: string;
  level: number;
  abstract: boolean;
  unit: Unit;
  values: Record<string, number | null>;
};

export type Statement = { periods: Period[]; rows: Row[] };

export type TrendPoint = {
  fy: number;
  revenue: number | null;
  net_income: number | null;
  net_margin: number | null;
};

export type Trend = { years: TrendPoint[]; revenue_label: string; net_income_label: string };

export type Filing = {
  form: string;
  filing_date: string;
  period_of_report: string;
  accession: string;
  document_url: string;
  index_url: string;
};

export type Lens = {
  ok: true;
  ticker: string;
  company: string;
  cik: number;
  filing: Filing;
  statements: { income: Statement; balance: Statement; cashflow: Statement };
  trend: Trend | null;
  trend_note: string | null;
  source: "live" | "sample";
  cached: boolean;
  fetched_at: string;
  fallback_reason?: string;
};

export type LensError = { ok: false; error: string; message: string };

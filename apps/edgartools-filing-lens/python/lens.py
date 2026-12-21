"""Filing Lens: latest 10-K statements and a 5-year trend for a US ticker, via edgartools.

Pure helpers (cache, limiter, shaping) import nothing heavy so the tests run without
edgartools. `fetch_live` imports edgar lazily.
"""
import json
import math
import os
import re
import threading
import time

# Vercel's disk is read-only except /tmp; edgartools writes its HTTP cache under this dir.
os.environ.setdefault("EDGAR_LOCAL_DATA_DIR", "/tmp/edgar")
# edgartools throttles its own HTTP calls with pyrate-limiter: keep it under SEC's 10 per second.
os.environ.setdefault("EDGAR_RATE_LIMIT_PER_SEC", "8")
DEFAULT_IDENTITY = "Filing Lens Demo filing-lens-demo@example.com"

CACHE_TTL = 6 * 3600
MAX_SEC_CALLS_PER_SEC = 8
TICKER_RE = re.compile(r"^[A-Za-z][A-Za-z0-9.\-]{0,9}$")

REVENUE_CONCEPTS = [
    "Revenues",
    "RevenueFromContractWithCustomerExcludingAssessedTax",
    "RevenueFromContractWithCustomerIncludingAssessedTax",
    "SalesRevenueNet",
    "RevenuesNetOfInterestExpense",
    "InterestAndDividendIncomeOperating",
]
NET_INCOME_CONCEPTS = ["NetIncomeLoss", "ProfitLoss", "NetIncomeLossAvailableToCommonStockholdersBasic"]


class LensError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code
        self.message = message


class RateLimiter:
    """Sliding window: at most `limit` acquires in any `window` seconds. Clock and sleep are injectable."""

    def __init__(self, limit=MAX_SEC_CALLS_PER_SEC, window=1.0, clock=time.monotonic, sleep=time.sleep):
        self.limit, self.window, self.clock, self.sleep = limit, window, clock, sleep
        self.stamps = []
        self.lock = threading.Lock()

    def acquire(self):
        while True:
            with self.lock:
                now = self.clock()
                self.stamps = [t for t in self.stamps if now - t < self.window]
                if len(self.stamps) < self.limit:
                    self.stamps.append(now)
                    return
                wait = self.window - (now - self.stamps[0])
            self.sleep(max(wait, 0.001))


class TickerCache:
    """Per-ticker cache with TTL. Concurrent callers for one ticker share one fetch."""

    def __init__(self, fetch, ttl=CACHE_TTL, clock=time.time):
        self.fetch, self.ttl, self.clock = fetch, ttl, clock
        self.items = {}
        self.inflight = {}
        self.lock = threading.Lock()

    def get(self, ticker):
        """Return (result, cache_hit)."""
        key = ticker.upper()
        with self.lock:
            hit = self.items.get(key)
            if hit and self.clock() - hit[0] < self.ttl:
                return hit[1], True
            ev = self.inflight.get(key)
            leader = ev is None
            if leader:
                ev = self.inflight[key] = {"done": threading.Event(), "result": None, "error": None}
        if not leader:
            ev["done"].wait()
            if ev["error"]:
                raise ev["error"]
            return ev["result"], True
        try:
            ev["result"] = self.fetch(key)
            with self.lock:
                self.items[key] = (self.clock(), ev["result"])
        except Exception as e:  # noqa: BLE001 - re-raised to every waiter
            ev["error"] = e
            raise
        finally:
            with self.lock:
                self.inflight.pop(key, None)
            ev["done"].set()
        return ev["result"], False


def clean_ticker(raw):
    t = (raw or "").strip().upper()
    if not TICKER_RE.match(t):
        raise LensError("bad_ticker", "Enter a US ticker such as AAPL (letters, digits, dot or dash).")
    return t


def num(x):
    try:
        f = float(x)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(f) or math.isinf(f) else f


def unit_of(concept):
    c = (concept or "").lower()
    if "pershare" in c or "per_share" in c:
        return "per_share"
    if "sharesoutstanding" in c or "weightedaverage" in c and "shares" in c or c.endswith("shares"):
        return "shares"
    return "usd"


PERIOD_COL = re.compile(r"^(\d{4}-\d{2}-\d{2})(?: \((\w+)\))?$")


def shape_statement(df):
    """A DataFrame from edgartools Statement.to_dataframe() to {periods, rows}."""
    cols = [c for c in df.columns if PERIOD_COL.match(str(c))]
    periods = [{"key": str(c), "end": PERIOD_COL.match(str(c)).group(1)} for c in cols]
    rows = []
    for _, r in df.iterrows():
        if bool(r.get("dimension")):
            continue
        concept = str(r.get("concept") or "")
        vals = {str(c): num(r[c]) for c in cols}
        is_abs = bool(r.get("abstract"))
        if not is_abs and all(v is None for v in vals.values()):
            continue
        rows.append({
            "concept": concept,
            "label": str(r.get("label") or concept),
            "level": int(r.get("level") or 0),
            "abstract": is_abs,
            "unit": unit_of(concept),
            "values": vals,
        })
    return {"periods": periods, "rows": rows}


def pick_row(df, concepts, words):
    """Find a row of a multi-period dataframe by concept first, then by label words."""
    idx = [str(i) for i in df.index]
    for c in concepts:
        for pos, i in enumerate(idx):
            if i == c or i.endswith("_" + c):
                return df.iloc[pos]
    for pos, lab in enumerate(df["label"].astype(str)):
        low = lab.lower()
        if any(w in low for w in words):
            return df.iloc[pos]
    return None


def shape_trend(df, years=5):
    """Multi-period income statement frame (columns 'FY 2026'...) to a revenue and net income trend."""
    fy_cols = [c for c in df.columns if re.match(r"^FY \d{4}$", str(c))]
    fy_cols = sorted(fy_cols, key=lambda c: int(str(c)[3:]), reverse=True)[:years]
    rev = pick_row(df, REVENUE_CONCEPTS, ["total revenue", "net sales", "revenues"])
    ni = pick_row(df, NET_INCOME_CONCEPTS, ["net income"])
    if rev is None or ni is None or not fy_cols:
        return None
    pts = []
    for c in sorted(fy_cols, key=lambda c: int(str(c)[3:])):
        r, n = num(rev[c]), num(ni[c])
        pts.append({"fy": int(str(c)[3:]), "revenue": r, "net_income": n,
                    "net_margin": (n / r) if r and n is not None else None})
    return {"years": pts, "revenue_label": str(rev["label"]), "net_income_label": str(ni["label"])}


def identity():
    return os.environ.get("EDGAR_IDENTITY") or DEFAULT_IDENTITY


_limiter = RateLimiter()


def fetch_live(ticker):
    """One real lookup through edgartools. Raises LensError for the cases a visitor can fix."""
    _limiter.acquire()
    from edgar import Company, set_identity  # imported late: heavy

    set_identity(identity())
    try:
        company = Company(ticker)
    except LookupError as e:  # edgartools CompanyNotFoundError; anything else is an outage and falls back to the sample
        raise LensError("unknown_ticker", f"No SEC filer found for {ticker}.") from e
    if getattr(company, "not_found", False):
        raise LensError("unknown_ticker", f"No SEC filer found for {ticker}.")
    filings = company.get_filings(form="10-K")
    if filings is None or len(filings) == 0:
        raise LensError("no_10k", f"{ticker} has no 10-K on file (foreign filers use 20-F or 40-F).")
    filing = filings.latest()
    fin = filing.obj().financials
    if fin is None:
        raise LensError("no_financials", f"The latest 10-K for {ticker} has no parsable financial statements.")
    statements = {}
    for key, name in (("income", "income_statement"), ("balance", "balance_sheet"), ("cashflow", "cash_flow_statement")):
        st = getattr(fin, name)()
        statements[key] = shape_statement(st.to_dataframe()) if st is not None else {"periods": [], "rows": []}
    trend, trend_note = None, None
    try:
        trend = shape_trend(company.income_statement(periods=6, annual=True).to_dataframe())
    except Exception as e:  # noqa: BLE001 - the tables still stand without the 5-year chart
        trend_note = f"5-year trend unavailable: {type(e).__name__}"
    return {
        "ticker": ticker,
        "company": str(company.name),
        "cik": int(company.cik),
        "filing": {
            "form": str(filing.form),
            "filing_date": str(filing.filing_date),
            "period_of_report": str(getattr(filing, "period_of_report", "") or ""),
            "accession": str(filing.accession_no),
            "document_url": str(filing.filing_url),
            "index_url": str(getattr(filing, "homepage_url", "") or ""),
        },
        "statements": statements,
        "trend": trend,
        "trend_note": trend_note,
        "source": "live",
        "fetched_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }


def sample():
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "sample", "AAPL.json")
    with open(path) as f:
        data = json.load(f)
    data["source"] = "sample"
    return data


CACHE = TickerCache(fetch_live)


def lookup(raw_ticker, cache=None):
    """The one entry point. Returns (payload, status_code, cache_hit)."""
    try:
        ticker = clean_ticker(raw_ticker)
        result, hit = (cache or CACHE).get(ticker)
        return {"ok": True, "cached": hit, **result}, 200, hit
    except LensError as e:
        return {"ok": False, "error": e.code, "message": e.message}, (404 if e.code != "bad_ticker" else 400), False
    except Exception as e:  # noqa: BLE001 - SEC down, timeouts, parse bugs: show the labelled sample
        s = sample()
        s.update(ok=True, cached=False, fallback_reason=f"{type(e).__name__}: live lookup failed")
        return s, 200, False

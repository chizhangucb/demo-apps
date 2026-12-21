import json
import os
import sys
import threading
import time
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "python"))
import lens  # noqa: E402

SAMPLE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "sample", "AAPL.json")


class FakeClock:
    def __init__(self):
        self.t = 0.0

    def now(self):
        return self.t

    def sleep(self, s):
        self.t += s


class RateLimiterTest(unittest.TestCase):
    def test_never_more_than_eight_in_any_second(self):
        c = FakeClock()
        rl = lens.RateLimiter(limit=8, window=1.0, clock=c.now, sleep=c.sleep)
        stamps = []
        for _ in range(100):
            rl.acquire()
            stamps.append(c.t)
        for i, t in enumerate(stamps):
            in_window = [s for s in stamps if t <= s < t + 1.0]
            self.assertLessEqual(len(in_window), 8, f"burst after call {i}")
        self.assertGreaterEqual(stamps[-1], 11.0)  # 100 calls at 8 per second take about 12 seconds


class TickerCacheTest(unittest.TestCase):
    def test_two_concurrent_requests_make_one_fetch(self):
        calls = []
        gate = threading.Event()

        def fetch(t):
            calls.append(t)
            gate.wait(2)
            return {"ticker": t}

        cache = lens.TickerCache(fetch)
        out = []
        ths = [threading.Thread(target=lambda: out.append(cache.get("aapl"))) for _ in range(2)]
        for th in ths:
            th.start()
        time.sleep(0.2)
        gate.set()
        for th in ths:
            th.join()
        self.assertEqual(calls, ["AAPL"])
        self.assertEqual(sorted(hit for _, hit in out), [False, True])

    def test_repeat_is_a_hit_until_ttl(self):
        now = [1000.0]
        calls = []
        cache = lens.TickerCache(lambda t: calls.append(t) or {"n": len(calls)}, ttl=60, clock=lambda: now[0])
        self.assertFalse(cache.get("MSFT")[1])
        self.assertTrue(cache.get("msft")[1])
        now[0] += 61
        self.assertFalse(cache.get("MSFT")[1])
        self.assertEqual(len(calls), 2)

    def test_error_reaches_every_waiter_and_is_not_cached(self):
        def boom(t):
            raise lens.LensError("unknown_ticker", "no")

        cache = lens.TickerCache(boom)
        for _ in range(2):
            with self.assertRaises(lens.LensError):
                cache.get("ZZZZ")


class LookupTest(unittest.TestCase):
    def test_bad_ticker_is_400(self):
        body, status, _ = lens.lookup("not a ticker!")
        self.assertEqual((status, body["ok"], body["error"]), (400, False, "bad_ticker"))

    def test_unknown_ticker_is_404(self):
        cache = lens.TickerCache(lambda t: (_ for _ in ()).throw(lens.LensError("unknown_ticker", "x")))
        body, status, _ = lens.lookup("zzzzzz", cache)
        self.assertEqual((status, body["error"]), (404, "unknown_ticker"))

    def test_sec_failure_falls_back_to_labelled_sample(self):
        cache = lens.TickerCache(lambda t: (_ for _ in ()).throw(TimeoutError("sec down")))
        body, status, _ = lens.lookup("AAPL", cache)
        self.assertEqual((status, body["source"], body["ok"]), (200, "sample", True))
        self.assertIn("fallback_reason", body)

    def test_success_reports_cache_hit(self):
        cache = lens.TickerCache(lambda t: {"ticker": t, "source": "live"})
        first, _, _ = lens.lookup("kO", cache)
        second, _, _ = lens.lookup("KO", cache)
        self.assertEqual((first["cached"], second["cached"], first["ticker"]), (False, True, "KO"))


class OutageTest(unittest.TestCase):
    def test_constructor_outage_is_not_unknown_ticker(self):
        # Only a LookupError means "no such filer"; a network failure must fall back to the sample.
        cache = lens.TickerCache(lambda t: (_ for _ in ()).throw(ConnectionError("sec down")))
        body, status, _ = lens.lookup("AAPL", cache)
        self.assertEqual((status, body["source"]), (200, "sample"))


class SampleTest(unittest.TestCase):
    def setUp(self):
        with open(SAMPLE) as f:
            self.s = json.load(f)

    def test_filing_link_is_sec_archives(self):
        self.assertTrue(self.s["filing"]["document_url"].startswith("https://www.sec.gov/Archives/"))
        self.assertTrue(self.s["filing"]["index_url"].startswith("https://www.sec.gov/Archives/"))

    def test_trend_latest_year_matches_income_table(self):
        inc = self.s["statements"]["income"]
        latest_key = inc["periods"][0]["key"]
        rev = next(r for r in inc["rows"] if r["label"] == "Net sales")["values"][latest_key]
        ni = next(r for r in inc["rows"] if r["label"] == "Net income")["values"][latest_key]
        last = self.s["trend"]["years"][-1]
        self.assertEqual((last["revenue"], last["net_income"]), (rev, ni))
        self.assertEqual(len(self.s["trend"]["years"]), 5)

    def test_three_statements_have_rows(self):
        for k in ("income", "balance", "cashflow"):
            self.assertGreater(len(self.s["statements"][k]["rows"]), 10, k)

    def test_identity_is_generic(self):
        self.assertNotIn("gmail", lens.DEFAULT_IDENTITY)
        self.assertTrue(lens.DEFAULT_IDENTITY.startswith("Filing Lens Demo"))


try:
    import pandas  # noqa: F401
    HAS_PANDAS = True
except ImportError:
    HAS_PANDAS = False


@unittest.skipUnless(HAS_PANDAS, "pandas not installed (it comes with edgartools)")
class ShapeTest(unittest.TestCase):
    def test_shape_trend_picks_revenue_and_net_income(self):
        import pandas as pd

        df = pd.DataFrame(
            {"label": ["Total Revenue", "Net Income"], "FY 2025": [100.0, 10.0], "FY 2024": [90.0, 8.0]},
            index=["Revenues", "NetIncomeLoss"],
        )
        t = lens.shape_trend(df)
        self.assertEqual([y["fy"] for y in t["years"]], [2024, 2025])
        self.assertAlmostEqual(t["years"][1]["net_margin"], 0.1)

    def test_shape_statement_drops_dimension_rows_and_empty_rows(self):
        import pandas as pd

        df = pd.DataFrame({
            "concept": ["us-gaap_Revenues", "us-gaap_Revenues", "us-gaap_Empty"],
            "label": ["Revenue", "Revenue by segment", "Nothing"],
            "2025-12-31 (FY)": [5.0, 3.0, float("nan")],
            "level": [1, 2, 1], "abstract": [False, False, False], "dimension": [False, True, False],
        })
        st = lens.shape_statement(df)
        self.assertEqual([r["label"] for r in st["rows"]], ["Revenue"])
        self.assertEqual(st["periods"][0]["end"], "2025-12-31")


if __name__ == "__main__":
    unittest.main()

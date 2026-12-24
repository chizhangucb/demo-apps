import json
import os
import sys
import unittest

try:
    import cvxpy  # noqa: F401
    HAVE = True
except ImportError:
    HAVE = False

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "python"))
try:
    import frontier  # noqa: E402
except ImportError:
    raise unittest.SkipTest("needs numpy; run with uv run --python 3.12 --with-requirements requirements.txt")

def _load(name):
    with open(os.path.join(ROOT, "data", name)) as f:
        return json.load(f)


DEFAULT = ["AAPL", "MSFT", "JPM", "XOM", "GLD", "TLT"]
# Max abs weight difference vs Riskfolio-Lib, per measure. Measured on the snapshot, with headroom.
PARITY_TOL = {"variance": 0.01, "cvar": 0.02, "mdd": 0.03}


class Validation(unittest.TestCase):
    def test_count_bounds(self):
        for t in (PRESETS4(), frontier.PRESETS[:9]):
            with self.assertRaises(frontier.InputError):
                frontier.validate(t, "variance", "minrisk")

    def test_unknown_and_duplicates(self):
        with self.assertRaises(frontier.InputError):
            frontier.validate(["AAPL", "MSFT", "JPM", "XOM", "ZZZZ"], "variance", "minrisk")
        with self.assertRaises(frontier.InputError):
            frontier.validate(["AAPL", "AAPL", "JPM", "XOM", "GLD"], "variance", "minrisk")

    def test_measure_and_objective(self):
        with self.assertRaises(frontier.InputError):
            frontier.validate(DEFAULT, "sortino", "minrisk")
        with self.assertRaises(frontier.InputError):
            frontier.validate(DEFAULT, "cvar", "maxreturn")

    def test_lookup_status_codes(self):
        body, status = frontier.lookup({"tickers": DEFAULT[:4], "measure": "cvar", "objective": "minrisk"})
        self.assertEqual((status, body["error"]), (400, "bad_request"))
        body, status = frontier.lookup("nope")
        self.assertEqual(status, 400)

    def test_default_ok_validates(self):
        frontier.validate(DEFAULT, "mdd", "maxsharpe")
        frontier.validate(frontier.PRESETS[:8], "mdd", "maxsharpe")


def PRESETS4():
    return frontier.PRESETS[:4]


class RiskValues(unittest.TestCase):
    def test_single_asset_risks_are_positive(self):
        import numpy as np
        R = frontier.returns_matrix(DEFAULT)
        for m in frontier.MEASURES:
            for i in range(len(DEFAULT)):
                self.assertGreater(frontier.risk_value(m, R, np.eye(len(DEFAULT))[i]), 0)

    def test_mdd_on_known_series(self):
        import numpy as np
        R = np.array([[0.10], [-0.05], [-0.10], [0.02]])
        self.assertAlmostEqual(frontier.risk_value("mdd", R, np.array([1.0])), 15.0, places=9)

    def test_cvar_on_known_series(self):
        import numpy as np
        R = np.array([[-0.10]] + [[0.01]] * 39)
        # alpha*T = 2: worst loss 0.10 plus the next 0.00... losses sorted: 0.10, -0.01... mean of (0.10, -0.01)
        self.assertAlmostEqual(frontier.risk_value("cvar", R, np.array([1.0])), 4.5, places=9)


@unittest.skipUnless(HAVE, "needs cvxpy-base, clarabel, numpy, scipy")
class Optimizer(unittest.TestCase):
    def test_properties_each_measure(self):
        for m in frontier.MEASURES:
            b = frontier.optimize(DEFAULT, m, "maxsharpe")
            for p in (b["minRisk"], b["maxSharpe"], *b["frontier"]):
                self.assertAlmostEqual(sum(p["w"]), 1.0, places=6)
                self.assertTrue(all(x >= 0 for x in p["w"]))
            self.assertLessEqual(b["minRisk"]["risk"], min(p["risk"] for p in b["frontier"]) + 1e-6)
            best = max(p["ratio"] for p in b["frontier"])
            self.assertGreaterEqual(b["maxSharpe"]["ratio"], best - 1e-3 * abs(best))
            self.assertEqual(len(b["frontier"]), frontier.POINTS)

    def test_frontier_is_monotone(self):
        b = frontier.optimize(DEFAULT, "variance", "minrisk")
        rets = [p["ret"] for p in b["frontier"]]
        risks = [p["risk"] for p in b["frontier"]]
        self.assertEqual(rets, sorted(rets))
        self.assertEqual(risks, sorted(risks))

    def test_objective_changes_chosen_portfolio(self):
        a = frontier.optimize(DEFAULT, "cvar", "minrisk")
        b = frontier.optimize(DEFAULT, "cvar", "maxsharpe")
        self.assertEqual(a["chosen"], "minrisk")
        self.assertEqual(b["chosen"], "maxsharpe")
        self.assertNotEqual(a["minRisk"]["w"], a["maxSharpe"]["w"])

    def test_measure_changes_frontier(self):
        a = frontier.optimize(DEFAULT, "variance", "minrisk")["maxSharpe"]["w"]
        b = frontier.optimize(DEFAULT, "mdd", "minrisk")["maxSharpe"]["w"]
        self.assertNotEqual([round(x, 2) for x in a], [round(x, 2) for x in b])

    def test_parity_with_riskfolio(self):
        parity = _load("parity.json")
        self.assertTrue(parity["cases"])
        for c in parity["cases"]:
            b = frontier.optimize(c["tickers"], c["measure"], c["objective"])
            mine = b["minRisk" if c["objective"] == "minrisk" else "maxSharpe"]["w"]
            diff = max(abs(mine[i] - c["weights"][t]) for i, t in enumerate(c["tickers"]))
            self.assertLess(diff, PARITY_TOL[c["measure"]], "%s %s %s: %.4f" % (c["tickers"], c["measure"], c["objective"], diff))

    def test_lookup_ok(self):
        body, status = frontier.lookup({"tickers": DEFAULT, "measure": "variance", "objective": "minrisk"})
        self.assertEqual(status, 200)
        self.assertEqual(body["source"], "live")


class Precomputed(unittest.TestCase):
    def test_every_case_present(self):
        pre = _load("precomputed.json")
        self.assertEqual(pre["tickers"], DEFAULT)
        for m in frontier.MEASURES:
            for o in frontier.OBJECTIVES:
                c = pre["cases"]["%s:%s" % (m, o)]
                self.assertEqual(c["source"], "scripted")
                self.assertAlmostEqual(sum(c["minRisk"]["w"]), 1.0, places=6)


if __name__ == "__main__":
    unittest.main()

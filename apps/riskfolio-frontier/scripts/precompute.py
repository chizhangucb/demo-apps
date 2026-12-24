"""Write data/precomputed.json: the default selection for every measure and objective, solved by
python/frontier.py. This is the SCRIPTED fallback the UI shows when the live function fails.
  python3 scripts/precompute.py   (needs cvxpy-base, clarabel, numpy, scipy)
"""
import json
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "python"))
import frontier  # noqa: E402

DEFAULT = ["AAPL", "MSFT", "JPM", "XOM", "GLD", "TLT"]
out = {"tickers": DEFAULT, "cases": {}}
for m in frontier.MEASURES:
    for o in frontier.OBJECTIVES:
        body = frontier.optimize(DEFAULT, m, o)
        body["source"] = "scripted"
        body["meta"]["ms"] = 0
        out["cases"]["%s:%s" % (m, o)] = body
json.dump(out, open(os.path.join(ROOT, "data", "precomputed.json"), "w"), separators=(",", ":"))
print("wrote", len(out["cases"]), "cases")

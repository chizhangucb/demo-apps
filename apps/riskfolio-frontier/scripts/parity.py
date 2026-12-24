"""Run the real Riskfolio-Lib on the bundled snapshot and write data/parity.json.

Offline only (the library installs 605 MB and is not part of the deployed function):
  uv run --python 3.12 --with riskfolio-lib python scripts/parity.py
"""
import json
import os

import pandas as pd
import riskfolio as rp

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SELECTIONS = [
    ["AAPL", "MSFT", "JPM", "XOM", "GLD", "TLT"],
    ["NVDA", "AMZN", "JNJ", "KO", "VNQ", "EEM", "GLD"],
]
RM = {"variance": "MV", "cvar": "CVaR", "mdd": "MDD"}
OBJ = {"minrisk": "MinRisk", "maxsharpe": "Sharpe"}

prices = json.load(open(os.path.join(ROOT, "data", "prices.json")))
df = pd.DataFrame(prices["prices"], index=pd.to_datetime(prices["dates"]))
out = {"riskfolioVersion": rp.__version__ if hasattr(rp, "__version__") else "unknown", "asOf": prices["asOf"], "cases": []}
for tickers in SELECTIONS:
    returns = df[tickers].pct_change().dropna()
    for m, rm in RM.items():
        for o, obj in OBJ.items():
            port = rp.Portfolio(returns=returns)
            port.assets_stats(method_mu="hist", method_cov="hist")
            w = port.optimization(model="Classic", rm=rm, obj=obj, rf=0, l=0, hist=True)
            weights = {t: float(w.loc[t].iloc[0]) for t in tickers}
            out["cases"].append({"tickers": tickers, "measure": m, "objective": o, "weights": weights})
            print(m, o, {t: round(v, 3) for t, v in weights.items()})
json.dump(out, open(os.path.join(ROOT, "data", "parity.json"), "w"), indent=1)

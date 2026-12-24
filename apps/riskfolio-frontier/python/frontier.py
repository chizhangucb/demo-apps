"""Efficient frontier for 3 risk measures with cvxpy + Clarabel.

Restates three of Riskfolio-Lib's convex models (MV, CVaR, MDD). No Riskfolio code is copied: the
full library installs 605 MB, too big for a Vercel function. scripts/parity.py runs the real
library offline and data/parity.json holds its weights for the tests.

Long-only, fully invested. Returns are daily simple returns; mean return is annualized (x252).
"""
import json
import math
import os
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")
PRESETS = ["AAPL", "MSFT", "NVDA", "AMZN", "JPM", "XOM", "JNJ", "KO", "GLD", "TLT", "VNQ", "EEM"]
MEASURES = ("variance", "cvar", "mdd")
OBJECTIVES = ("minrisk", "maxsharpe")
MIN_ASSETS, MAX_ASSETS = 5, 8
POINTS = 25
ALPHA = 0.05
DAYS = 252
RISK_FREE = 0.0

UNITS = {
    "variance": ("Volatility", "annualized, %"),
    "cvar": ("CVaR 95%", "daily loss, %"),
    "mdd": ("Max drawdown", "uncompounded, whole sample, %"),
}

_PRICES = None


class InputError(ValueError):
    pass


def load_prices():
    global _PRICES
    if _PRICES is None:
        with open(os.path.join(DATA, "prices.json")) as f:
            _PRICES = json.load(f)
    return _PRICES


def returns_matrix(tickers):
    p = load_prices()["prices"]
    px = np.array([p[t] for t in tickers], dtype=float).T
    return px[1:] / px[:-1] - 1.0


def validate(tickers, measure, objective):
    if not isinstance(tickers, list) or not all(isinstance(t, str) for t in tickers):
        raise InputError("tickers must be a list of symbols")
    if len(set(tickers)) != len(tickers):
        raise InputError("tickers must be unique")
    unknown = [t for t in tickers if t not in PRESETS]
    if unknown:
        raise InputError("unknown ticker: " + ", ".join(unknown) + ". Pick from the preset list.")
    if not MIN_ASSETS <= len(tickers) <= MAX_ASSETS:
        raise InputError("pick %d to %d tickers, got %d" % (MIN_ASSETS, MAX_ASSETS, len(tickers)))
    if measure not in MEASURES:
        raise InputError("measure must be one of " + ", ".join(MEASURES))
    if objective not in OBJECTIVES:
        raise InputError("objective must be one of " + ", ".join(OBJECTIVES))


# ---- risk evaluation in numpy (what the screen reports) ----

def risk_value(measure, R, w):
    """Risk of weights w in display units: volatility % (annual), CVaR % (daily), max drawdown %."""
    r = R @ w
    if measure == "variance":
        return float(np.std(r, ddof=1) * math.sqrt(DAYS) * 100)
    if measure == "cvar":
        losses = np.sort(-r)[::-1]
        k = ALPHA * len(losses)
        n = int(math.floor(k))
        tail = losses[:n].sum() + (k - n) * (losses[n] if n < len(losses) else 0.0)
        return float(tail / k * 100)
    cum = np.concatenate([[0.0], np.cumsum(r)])
    return float(np.max(np.maximum.accumulate(cum) - cum) * 100)


def annual_return(mu, w):
    return float(mu @ w * 100)


# ---- cvxpy models ----

def _risk_expr(cp, measure, R, x):
    """Risk of x (any positive scaling of weights) as a convex expression, plus its constraints.
    Homogeneous of degree one in x, which is what the max-ratio transform needs."""
    T = R.shape[0]
    if measure == "variance":
        Rc = R - R.mean(axis=0)
        return cp.norm(Rc @ x, 2) / math.sqrt(T - 1), []
    if measure == "cvar":
        z = cp.Variable()
        u = cp.Variable(T, nonneg=True)
        return z + cp.sum(u) / (ALPHA * T), [u >= -R @ x - z]
    U = cp.Variable(T + 1)
    cons = [U[0] == 0, U[1:] >= 0, U[1:] >= U[:-1] - R @ x]
    d = cp.Variable()
    return d, cons + [U <= d]


def _solve(cp, prob, x):
    try:
        prob.solve(solver=cp.CLARABEL)
    except cp.error.SolverError as e:
        raise RuntimeError("solver failed: %s" % e)
    if prob.status not in ("optimal", "optimal_inaccurate") or x.value is None:
        raise RuntimeError("solver status " + str(prob.status))


def _clean(w):
    w = np.clip(np.asarray(w, dtype=float), 0.0, None)
    w[w < 1e-6] = 0.0
    return w / w.sum()


def min_risk(measure, R, mu, target=None):
    import cvxpy as cp
    n = R.shape[1]
    w = cp.Variable(n)
    risk, cons = _risk_expr(cp, measure, R, w)
    cons = cons + [cp.sum(w) == 1, w >= 0]
    if target is not None:
        cons.append(mu @ w >= target - 1e-9)
    prob = cp.Problem(cp.Minimize(risk), cons)
    _solve(cp, prob, w)
    return _clean(w.value)


def max_sharpe(measure, R, mu):
    """Charnes-Cooper: minimise risk(y) with (mu - rf)'y = 1, y >= 0, then w = y / sum(y)."""
    import cvxpy as cp
    n = R.shape[1]
    ex = mu - RISK_FREE
    if ex.max() <= 0:
        raise InputError("no selected asset beat the risk-free rate, so max Sharpe is undefined")
    y = cp.Variable(n, nonneg=True)
    risk, cons = _risk_expr(cp, measure, R, y)
    prob = cp.Problem(cp.Minimize(risk), cons + [ex @ y == 1])
    _solve(cp, prob, y)
    return _clean(y.value)


def _point(measure, R, mu, w):
    risk = risk_value(measure, R, w)
    ret = annual_return(mu, w)
    return {"risk": risk, "ret": ret, "ratio": ret / risk if risk > 0 else None, "w": [float(x) for x in w]}


def optimize(tickers, measure, objective):
    """Pure function: validate, solve, return the JSON body. Raises InputError or RuntimeError."""
    validate(tickers, measure, objective)
    t0 = time.time()
    R = returns_matrix(tickers)
    mu = R.mean(axis=0) * DAYS
    w_min = min_risk(measure, R, mu)
    w_ms = max_sharpe(measure, R, mu)
    lo = float(mu @ w_min)
    hi = float(mu.max())
    targets = [lo + (hi - lo) * i / (POINTS - 1) for i in range(POINTS)]
    frontier = [_point(measure, R, mu, w_min)]
    for tg in targets[1:-1]:
        frontier.append(_point(measure, R, mu, min_risk(measure, R, mu, tg)))
    frontier.append(_point(measure, R, mu, np.eye(len(tickers))[int(mu.argmax())]))
    assets = []
    for i, t in enumerate(tickers):
        e = np.eye(len(tickers))[i]
        assets.append({"ticker": t, "risk": risk_value(measure, R, e), "ret": annual_return(mu, e)})
    label, unit = UNITS[measure]
    prices = load_prices()
    return {
        "ok": True,
        "source": "live",
        "tickers": tickers,
        "measure": measure,
        "objective": objective,
        "chosen": "minrisk" if objective == "minrisk" else "maxsharpe",
        "riskLabel": label,
        "riskUnit": unit,
        "minRisk": _point(measure, R, mu, w_min),
        "maxSharpe": _point(measure, R, mu, w_ms),
        "frontier": frontier,
        "assets": assets,
        "meta": {
            "asOf": prices["asOf"],
            "from": prices["from"],
            "days": int(R.shape[0]),
            "riskFree": RISK_FREE,
            "solver": "Clarabel via cvxpy",
            "ms": int((time.time() - t0) * 1000),
        },
    }


def lookup(payload):
    """JSON in, (body, status) out, for the Vercel handler and the local runner."""
    try:
        if not isinstance(payload, dict):
            raise InputError("send a JSON object with tickers, measure and objective")
        return optimize(payload.get("tickers"), payload.get("measure"), payload.get("objective")), 200
    except InputError as e:
        return {"ok": False, "error": "bad_request", "message": str(e)}, 400
    except Exception as e:  # solver or data failure: the UI shows the scripted fallback
        return {"ok": False, "error": "solver", "message": str(e)[:200]}, 500

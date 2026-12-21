"""Vercel Python function: GET /api/filing?ticker=AAPL.

Live results get a CDN cache header, so repeat visits for a ticker never reach SEC from
any instance. The in-process TickerCache in python/lens.py covers a warm instance.
"""
import json
import os
import sys
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "python"))
import lens  # noqa: E402

CDN = "public, s-maxage=%d, stale-while-revalidate=86400" % lens.CACHE_TTL


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        ticker = (parse_qs(urlparse(self.path).query).get("ticker") or [""])[0]
        body, status, _ = lens.lookup(ticker)
        cacheable = status == 200 and body.get("source") == "live"
        data = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json; charset=utf-8")
        self.send_header("cache-control", CDN if cacheable else "no-store")
        self.end_headers()
        self.wfile.write(data)

"""Vercel Python function: POST /api/optimize with {tickers, measure, objective}.

Runs the cvxpy models in python/frontier.py. Never cached: the body depends on the request.
"""
import json
import os
import sys
from http.server import BaseHTTPRequestHandler

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "python"))
import frontier  # noqa: E402


class handler(BaseHTTPRequestHandler):
    def _send(self, body, status):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json; charset=utf-8")
        self.send_header("cache-control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        try:
            n = int(self.headers.get("content-length") or 0)
            payload = json.loads(self.rfile.read(min(n, 4096)) or b"{}")
        except ValueError:
            payload = None
        body, status = frontier.lookup(payload)
        self._send(body, status)

    def do_GET(self):
        self._send({"ok": False, "error": "method", "message": "POST tickers, measure and objective"}, 405)

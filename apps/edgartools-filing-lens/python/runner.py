"""Local dev entry: `python3 python/runner.py AAPL` prints the same JSON the Vercel function serves."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lens  # noqa: E402

if __name__ == "__main__":
    payload, status, _ = lens.lookup(sys.argv[1] if len(sys.argv) > 1 else "AAPL")
    print(json.dumps({"status": status, "body": payload}))

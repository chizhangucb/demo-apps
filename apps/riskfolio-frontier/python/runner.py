"""Local dev entry: reads a JSON payload on argv[1] and prints the body the Vercel function serves."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import frontier  # noqa: E402

if __name__ == "__main__":
    body, status = frontier.lookup(json.loads(sys.argv[1]))
    print(json.dumps({"status": status, "body": body}))

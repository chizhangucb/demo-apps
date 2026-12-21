import { spawn } from "node:child_process";
import path from "node:path";

export const dynamic = "force-dynamic";

const appRoot = process.cwd();

function run(ticker: string): Promise<{ status: number; body: unknown }> {
  const runner = path.join(appRoot, "python", "runner.py");
  // `uv` brings edgartools on demand. Set PYTHON_BIN to use a venv that already has it.
  const [cmd, args] = process.env.PYTHON_BIN
    ? [process.env.PYTHON_BIN, [runner, ticker]]
    : ["uv", ["run", "--quiet", "--python", "3.12", "--with", "edgartools==6.7.0", "python", runner, ticker]];
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd: appRoot });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", (code) => {
      try {
        const lines = out.trim().split("\n");
        resolve(JSON.parse(lines[lines.length - 1]));
      } catch {
        reject(new Error(`runner exited ${code}: ${err.slice(-300)}`));
      }
    });
  });
}

export async function GET(req: Request) {
  // Dev only: on Vercel /api/filing is the Python function and this route must not spawn anything.
  if (process.env.NODE_ENV !== "development") return new Response("Not found", { status: 404 });
  const ticker = new URL(req.url).searchParams.get("ticker") ?? "";
  try {
    const { status, body } = await run(ticker);
    return Response.json(body, { status, headers: { "cache-control": "no-store" } });
  } catch (e) {
    return Response.json({ ok: false, error: "runner", message: String(e) }, { status: 500 });
  }
}

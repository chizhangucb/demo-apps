import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Demo apps whose live Claude calls live in src/server/claude.ts. */
const APPS = [
  "agent-taste-lab",
  "claude-agent-loops",
  "claude-code-mods",
  "claude-cost-tuner",
  "cutaway-lab",
  "equity-research-desk",
  "hermes-skill-loop",
  "magpie-routing-groups",
  "opendots-coworkers",
  "tradingagents-debate-room",
  "yobiru-agent-mesh",
];

const read = (path: string) => readFileSync(join(import.meta.dir, "..", "apps", path), "utf8");

test("live Claude goes through AI Gateway with the OIDC token, never an API key", () => {
  const wrong = APPS.filter((app) => {
    const src = read(`${app}/src/server/claude.ts`);
    return !src.includes("https://ai-gateway.vercel.sh") || !src.includes("getVercelOidcToken") || /ANTHROPIC_(API_KEY|WORKSPACE_ID)/.test(src);
  });
  expect(wrong).toEqual([]);
});

test("rate limit ticket signing never falls back to a public constant on Vercel", () => {
  for (const path of ["claude-cost-tuner/src/lib/rate-limit.ts", "tradingagents-debate-room/src/lib/ticket.ts"]) {
    const src = read(path);
    expect(src).not.toContain("ANTHROPIC_API_KEY");
    expect(src).toContain('if (process.env.VERCEL && !process.env.RUN_TICKET_SECRET) throw new Error("RUN_TICKET_SECRET is not set.");');
  }
});

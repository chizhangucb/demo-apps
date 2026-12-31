# Jev Inbox Triage

Single-user demo: paste support-style messages and let Jev (TypeSafe System
One) triage them — department route (**Choice**), urgency (**Score**), and a
human-review flag (**Noul**) — each with calibrated confidence and an
act-only-if-confident gate.

## Run

```sh
cd apps/jev-inbox-triage
bun install
bun run dev
```

Open http://localhost:5173, click **Load samples**, then **Triage 5 messages**.

## Environment

No API key. Live Jev (`typesafe-ai/jev`) goes through
[Vercel AI Gateway](https://vercel.com/docs/ai-gateway/sdks-and-apis/typesafe)
with the Vercel OIDC token, using the official `@typesafe-ai/sdk`. On Vercel the
token comes with each request. Locally, run `vercel link` then
`vercel env pull`; the dev server loads `VERCEL_OIDC_TOKEN` through Vite's
`loadEnv` (no `VITE_` prefix, so it stays server-only).

Without a token the app stays usable: a banner says so and results come from
clearly-labeled local sample heuristics. The header badge shows
`live · AI Gateway` or `sample mode`. The token never reaches the browser; the
SDK runs behind `POST /api/triage` (`server/triage.ts`).

## Deploy to Vercel

The Vite dev middleware only exists locally, so production uses **Vercel
serverless functions** in `api/` that import the exact same `server/triage.ts`
logic:

| Route              | File            | Handler                                        |
| ------------------ | --------------- | ---------------------------------------------- |
| `GET /api/status`  | `api/status.ts` | web-standard `GET(): Response`                 |
| `POST /api/triage` | `api/triage.ts` | web-standard `POST(request: Request)`          |

They use Vercel's Node runtime with [web-standard method handlers](https://vercel.com/docs/functions/functions-api-reference)
(exporting `GET`/`POST` gives automatic 405s for other methods), so there are
no extra dependencies and no `@vercel/node` types. The frontend already calls
relative `/api/*` URLs, so everything stays same-origin — no CORS setup.

`vercel.json` (in this app directory) pins the rest:

- `installCommand: bun install` / `buildCommand: bun run build` — Vercel
  supports Bun natively and also auto-detects it from `bun.lock`.
- `framework: vite`, `outputDirectory: dist`.
- SPA fallback rewrite `/((?!api/).*) → /index.html` that leaves `/api/*`
  to the serverless functions.

### One-time setup

1. In [Vercel](https://vercel.com/new), import the `demo-apps` GitHub repo.
2. Set **Root Directory** to `apps/jev-inbox-triage` (Project → Settings →
   Build & Development if you missed it during import). This is a monorepo:
   one Vercel project per demo app is fine for now.
3. No environment variables: OIDC is on by default for Vercel projects.
4. Deploy.

Any client-side route falls back to `index.html`, while `/api/*` keeps hitting
the functions.

Local `bun run dev` is unchanged — the Vite middleware still serves `/api/*`
in dev, and `api/*.ts` is only used by Vercel.

## What Jev is doing

One `systemOne` call per message with three questions:

- `choice` — which support department should handle this (billing, technical,
  account, orders, other), returning a label plus per-label probabilities.
- `score` — urgency on a 0–3 rubric (can wait → critical), returning an
  expected score and confidence.
- `noul` — should a human review this before any automated action, returning
  P(yes).

The UI renders confidence bars for each answer and applies a gate: a message
is auto-routed only when the department confidence beats the slider threshold
(default 75%) and the human-review probability stays under 50%. Otherwise it
is held for a human.

## Stack

Bun · Vite · React · Tailwind · shadcn/ui · `@typesafe-ai/sdk`

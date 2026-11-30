import { handleReview, liveEnabled } from "@/lib/review";
import { reviewWithClaude } from "@/server/claude";

export const maxDuration = 60;

export async function GET() {
  return Response.json({ live: liveEnabled(process.env) }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: Request) {
  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  const { status, data } = await handleReview(body, process.env, reviewWithClaude);
  return Response.json(data, { status });
}

import { liveEnabled, modelFor } from "@/server/claude";

export const dynamic = "force-dynamic";

/** Whether the live Claude run can start. Never returns the key. */
export async function GET() {
  return Response.json({ live: liveEnabled(), model: liveEnabled() ? modelFor() : null });
}

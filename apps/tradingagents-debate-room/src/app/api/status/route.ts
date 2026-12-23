import { liveEnabled, modelName } from "@/server/claude";

export async function GET() {
  return Response.json({ live: liveEnabled(), model: liveEnabled() ? modelName() : null });
}

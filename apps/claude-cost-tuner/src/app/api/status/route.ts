import { connection } from "next/server";
import { liveEnabled, modelFor } from "@/server/claude";

export async function GET() {
  // Read the env at request time, not at build time.
  await connection();
  return Response.json({ live: liveEnabled(), model: modelFor() }, { headers: { "cache-control": "no-store" } });
}

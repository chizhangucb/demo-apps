import { Lab } from "@/components/lab";
import { liveEnabled } from "@/server/claude";

export const dynamic = "force-dynamic";

export default function Home() {
  return <Lab liveAvailable={liveEnabled()} />;
}

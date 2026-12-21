import { LensApp } from "@/components/lens-app";
import sample from "../../data/sample/AAPL.json";
import type { Lens } from "@/lib/types";

export default function Page() {
  return <LensApp initial={{ ...(sample as unknown as Lens), ok: true, cached: false, source: "sample" }} />;
}

import type { MainModule, MjModel } from "@mujoco/mujoco";
import { compileScene, meshNames } from "@/sim/load";

async function fetchOk(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res;
}

let engine: Promise<{ mj: MainModule; model: MjModel }> | null = null;

/** Load MuJoCo (WASM) and the YAM arm once per page. */
export function loadEngine() {
  engine ??= (async () => {
    const { default: loadMujoco } = await import("@mujoco/mujoco");
    const [mj, yamXml] = await Promise.all([
      loadMujoco({ locateFile: () => "/mujoco/mujoco.wasm" }),
      fetchOk("/yam/yam.xml").then((r) => r.text()),
    ]);
    const meshes = await Promise.all(
      meshNames(yamXml).map(async (n) => [n, new Uint8Array(await (await fetchOk(`/yam/assets/${n}`)).arrayBuffer())] as const),
    );
    return { mj, model: compileScene(mj, yamXml, new Map(meshes)) };
  })();
  engine.catch(() => (engine = null));
  return engine;
}

import type { MainModule, MjModel } from "@mujoco/mujoco";
import { sceneXml } from "./scene";

/** Mesh files named by yam.xml. */
export const meshNames = (yamXml: string) => [...yamXml.matchAll(/mesh file="([^"]+)"/g)].map((m) => m[1]);

/** Write the YAM files into MuJoCo's in-memory file system and compile the cookie scene. */
export function compileScene(mj: MainModule, yamXml: string, meshes: Map<string, Uint8Array>): MjModel {
  const fs = (mj as unknown as { FS: { mkdirTree(p: string): void; writeFile(p: string, d: string | Uint8Array): void } }).FS;
  fs.mkdirTree("/yam/assets");
  for (const [name, bytes] of meshes) fs.writeFile(`/yam/assets/${name}`, bytes);
  fs.writeFile("/yam/yam.xml", yamXml);
  fs.writeFile("/yam/scene.xml", sceneXml());
  return mj.MjModel.from_xml_path("/yam/scene.xml");
}

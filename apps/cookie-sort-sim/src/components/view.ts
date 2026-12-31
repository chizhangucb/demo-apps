import type { MainModule, MjModel } from "@mujoco/mujoco";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { BELT, BOXES, FLAVOURS } from "@/sim/scene";
import type { CookieSim } from "@/sim/sim";

const PLANE = 0;
const CYLINDER = 5;
const BOX = 6;
const MESH = 7;
/** yam.xml puts its collision shapes in group 3; only the visual meshes and our own shapes are drawn. */
const COLLISION_GROUP = 3;

function meshGeometry(model: MjModel, id: number): THREE.BufferGeometry {
  const vertAt = model.mesh_vertadr[id];
  const faceAt = model.mesh_faceadr[id];
  const vertices = model.mesh_vert.slice(3 * vertAt, 3 * (vertAt + model.mesh_vertnum[id]));
  const faces = model.mesh_face.slice(3 * faceAt, 3 * (faceAt + model.mesh_facenum[id]));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(vertices), 3));
  geometry.setIndex(new THREE.BufferAttribute(Uint32Array.from(faces), 1));
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  geometry.dispose();
  return flat;
}

function label(text: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#3b2a1a";
  ctx.font = "600 34px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 32);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false }));
  sprite.scale.set(0.24, 0.06, 1);
  return sprite;
}

/** Draws the MuJoCo geoms with three.js. Z is up, as in MuJoCo. */
export function createView(mj: MainModule, model: MjModel, host: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#efe9df");
  const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 20);
  camera.up.set(0, 0, 1);
  camera.position.set(0.98, -0.5, 0.66);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0.2, 0, 0.08);
  controls.minDistance = 0.4;
  controls.maxDistance = 2.5;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.update();

  scene.add(new THREE.HemisphereLight("#ffffff", "#8a7b68", 1.8));
  const sun = new THREE.DirectionalLight("#ffffff", 1.6);
  sun.position.set(0.5, -0.4, 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -0.8, right: 0.8, top: 0.8, bottom: -0.8 });
  scene.add(sun);

  const meshes: { id: number; object: THREE.Mesh }[] = [];
  const cache = new Map<number, THREE.BufferGeometry>();
  for (let i = 0; i < model.ngeom; i++) {
    if (model.geom_group[i] === COLLISION_GROUP) continue;
    const type = model.geom_type[i];
    const [a, b, c] = [model.geom_size[3 * i], model.geom_size[3 * i + 1], model.geom_size[3 * i + 2]];
    let geometry: THREE.BufferGeometry;
    if (type === MESH) {
      const id = model.geom_dataid[i];
      if (!cache.has(id)) cache.set(id, meshGeometry(model, id));
      geometry = cache.get(id)!;
    } else if (type === BOX) geometry = new THREE.BoxGeometry(2 * a, 2 * b, 2 * c);
    else if (type === CYLINDER) geometry = new THREE.CylinderGeometry(a, a, 2 * b, 32).rotateX(Math.PI / 2);
    else if (type === PLANE) geometry = new THREE.PlaneGeometry(2 * a, 2 * b);
    else continue;

    // Mesh colours come from the material, our own shapes carry rgba on the geom.
    const material = model.geom_matid[i];
    const rgba = material >= 0 ? model.mat_rgba.slice(4 * material, 4 * material + 3) : model.geom_rgba.slice(4 * i, 4 * i + 3);
    const object = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(rgba[0], rgba[1], rgba[2], THREE.SRGBColorSpace), roughness: 0.65 }),
    );
    object.castShadow = type !== PLANE;
    object.receiveShadow = true;
    object.matrixAutoUpdate = false;
    scene.add(object);
    meshes.push({ id: i, object });
  }

  // Stripes that move with the belt, so its speed is visible.
  const stripeGap = 0.09;
  const stripes = new THREE.Group();
  const stripeMaterial = new THREE.MeshBasicMaterial({ color: "#5b5f66" });
  const stripeCount = Math.floor((BELT.yStart - BELT.yEnd) / stripeGap);
  for (let i = 0; i < stripeCount; i++) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(2 * BELT.halfWidth, 0.008), stripeMaterial);
    stripe.position.set(BELT.x, BELT.yStart - i * stripeGap, BELT.top + 0.0006);
    stripes.add(stripe);
  }
  scene.add(stripes);

  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.03, 0.038, 40),
    new THREE.MeshBasicMaterial({ color: "#e4572e", side: THREE.DoubleSide, depthTest: false }),
  );
  marker.renderOrder = 1;
  scene.add(marker);

  for (const name of FLAVOURS) {
    const sprite = label(name);
    sprite.position.set(BOXES[name].x, BOXES[name].y, 0.13);
    scene.add(sprite);
  }

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    // Widen the view on narrow screens so both boxes stay in frame.
    camera.fov = Math.min(80, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(21)) * Math.max(1, 1.35 / camera.aspect))));
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  return {
    draw(sim: CookieSim) {
      const p = sim.data.geom_xpos;
      const m = sim.data.geom_xmat;
      for (const { id, object } of meshes) {
        const r = 9 * id;
        object.matrix.set(m[r], m[r + 1], m[r + 2], p[3 * id], m[r + 3], m[r + 4], m[r + 5], p[3 * id + 1], m[r + 6], m[r + 7], m[r + 8], p[3 * id + 2], 0, 0, 0, 1);
        object.matrixWorldNeedsUpdate = true;
      }
      stripes.position.y = -((sim.beltTravel) % stripeGap);
      marker.visible = sim.aimPoint !== null;
      if (sim.aimPoint) marker.position.set(sim.aimPoint[0], sim.aimPoint[1], BELT.top + 0.002);
      controls.update();
      renderer.render(scene, camera);
    },
    dispose() {
      observer.disconnect();
      controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

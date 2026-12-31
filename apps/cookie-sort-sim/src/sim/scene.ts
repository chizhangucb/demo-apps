export const BELT = { x: 0.3, halfWidth: 0.06, top: 0.05, yStart: 0.45, yEnd: -0.45 };
export const COOKIE = { radius: 0.028, halfHeight: 0.01 };
export const FLAVOURS = ["chocolate", "vanilla"] as const;
export type Flavour = (typeof FLAVOURS)[number];
export const BOXES: Record<Flavour, { x: number; y: number }> = {
  chocolate: { x: 0.1, y: 0.3 },
  vanilla: { x: 0.1, y: -0.3 },
};
export const BOX = { half: 0.07, wall: 0.006, height: 0.05 };
export const POOL = 12;
export const TIMESTEP = 0.004;

export const flavourOf = (slot: number): Flavour => FLAVOURS[slot % 2];

function boxGeoms(name: Flavour): string {
  const { x, y } = BOXES[name];
  const h = BOX.height / 2;
  const t = BOX.wall / 2;
  const wall = (id: string, px: number, py: number, sx: number, sy: number) =>
    `<geom name="box_${name}_${id}" type="box" pos="${px} ${py} ${h}" size="${sx} ${sy} ${h}" rgba="0.62 0.44 0.26 1"/>`;
  return [
    wall("n", x, y + BOX.half, BOX.half, t),
    wall("s", x, y - BOX.half, BOX.half, t),
    wall("e", x + BOX.half, y, t, BOX.half),
    wall("w", x - BOX.half, y, t, BOX.half),
  ].join("");
}

/** MJCF scene: the menagerie YAM arm (yam.xml, included unchanged) plus our belt, boxes and cookies. */
export function sceneXml(): string {
  const beltHalfLength = (BELT.yStart - BELT.yEnd) / 2;
  let cookies = "";
  for (let i = 0; i < POOL; i++) {
    const rgba = flavourOf(i) === "chocolate" ? "0.36 0.2 0.1 1" : "0.93 0.8 0.52 1";
    cookies += `<body name="cookie${i}" pos="${1 + i * 0.08} 0 ${COOKIE.halfHeight}"><freejoint/><geom name="cookie${i}" type="cylinder" size="${COOKIE.radius} ${COOKIE.halfHeight}" mass="0.02" rgba="${rgba}"/></body>`;
  }
  return `<mujoco model="cookie sort">
<include file="yam.xml"/>
<option timestep="${TIMESTEP}"/>
<worldbody>
<geom name="floor" type="plane" size="2 2 0.05" pos="0 0 -0.002" rgba="0.86 0.83 0.78 1"/>
<geom name="belt" type="box" pos="${BELT.x} 0 ${BELT.top / 2}" size="${BELT.halfWidth} ${beltHalfLength} ${BELT.top / 2}" rgba="0.2 0.21 0.23 1"/>
${boxGeoms("chocolate")}${boxGeoms("vanilla")}
${cookies}
</worldbody>
</mujoco>`;
}

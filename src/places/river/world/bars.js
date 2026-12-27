import { fbm, lerp, noise2, smoothstep } from '../../../world/landscape/noise.js';

/** Horizontal unit vector the water flows along. */
export const FLOW = (() => {
  const l = Math.hypot(0.4, 1);
  return { x: 0.4 / l, z: -1 / l };
})();
const BED = -2.3;
/**
 * What the river has laid down and will take away again. x, z, half its length along the current, half its width, height of
 * its back above the water, and how far it bends toward the north bank.
 */
const BARS = [
  // spits and islands upstream of the landing
  [-142, -44, 24, 8, 0.24, 5],
  [-96, -38, 17, 6, 0.16, -4],
  [-176, -12, 30, 8, 0.2, 7],
  [-118, 10, 34, 9, 0.24, -6],
  [-228, 26, 46, 12, 0.18, 9],
  [-160, 62, 44, 11, 0.26, 8],
  [-66, 44, 26, 8, 0.12, 4],
  [-262, 110, 60, 14, 0.24, -10],
  // shoals that never come out of the water
  [-206, -34, 26, 9, -0.3, -5],
  [-60, -8, 24, 9, -0.22, 5],
  [-196, 48, 40, 10, -0.35, 6],
  [-100, 84, 46, 13, -0.28, -8],
  // below the ferry
  [-200, -124, 22, 5, -0.34, 3],
  [-181, -168, 26, 6, 0.14, -4],
  [-170, -222, 30, 7, -0.25, 4],
  [-150, -282, 44, 9, 0.2, 5],
];

/** Height of the river bed `d` metres from the bank, with its shoals. */
export function riverBed(x, z, d) {
  const along = x * FLOW.x + z * FLOW.z,
    across = x * FLOW.z - z * FLOW.x;
  const ridges = fbm(along / 58 + 0.3 * noise2(across / 30, 1, 4), across / 13, 3, 29);
  let h = Math.min(BED * smoothstep(0, 16, d) + 2.6 * Math.max(0, ridges) * smoothstep(8, 22, d), -0.72 * smoothstep(0, 7, d));
  for (const [cx, cz, long, wide, back, bend] of BARS) {
    const dx = x - cx,
      dz = z - cz,
      a = (dx * FLOW.x + dz * FLOW.z) / long;
    if (Math.abs(a) > 1.6) continue;
    const b = (-dx * FLOW.z + dz * FLOW.x - bend * a * a) / (wide * (1 - 0.35 * a));
    const r = Math.hypot(a, b) + 0.34 * noise2(x / 13, z / 13, cx) + 0.12 * noise2(x / 4.5, z / 4.5, cz);
    if (r < 1.5) h = Math.max(h, lerp(back + 0.05 * noise2(x / 6, z / 6, 7), BED, smoothstep(0.45, 1.5, r) ** 0.8));
  }
  return h;
}

/** Low ridges that each flood has left along the bank, `inland` metres from the water. */
export const ridges = (x, z, inland) =>
  0.075 * Math.sin(inland / 1.7 + 4 * noise2(x / 17, z / 17, 66)) * smoothstep(0.5, 3, inland) * smoothstep(26, 10, inland);

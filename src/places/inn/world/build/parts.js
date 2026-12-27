import { archCurve, archFill, archWall, box, empty, lathe, mudBox, panel, quad, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
export { archFill, archWall, box, lathe, mudBox, quad, sheet, tube };

/** Block of masonry standing on y; joints run on from one block to the next because the texture is laid in metres. */
export const block = (k, name, w, h, d, x, y, z) => k.tile(name, box(w, h, d, { bevel: 0.02, skipBottom: y <= 0 }), x, y, z);
/** Flat face looking along +z. */
export const face = (k, name, w, h, x, y, z, turn = 0) => k.tile(name, panel(w, h), x, y, z, turn);
/** Flat floor or roof looking up. */
export const floor = (k, name, w, d, x, y, z) =>
  k.tile(
    name,
    sheet((u, v) => [(u - 0.5) * w, 0, (0.5 - v) * d], 1, 1, w, d),
    x,
    y,
    z,
  );

/** Half of a round column growing out of a wall at z = 0. */
const halfColumn = (r, h) => sheet((u, v) => [-Math.cos(u * Math.PI) * r, v * h, Math.sin(u * Math.PI) * r], 10, 1, Math.PI * r, h);

/** The ribbed wall of the old brick forts: half columns, joined at the top by small arches. Middle of the wall at x. */
export function ribs(k, { w, x = 0, y = 0, z = 0, h, gap = 1.5, r = 0.5 }) {
  const n = Math.max(1, Math.round(w / gap)),
    g = w / n,
    rise = g * 0.42,
    top = 0.42;
  const column = halfColumn(r, h - rise - top + 0.02),
    arch = archWall({ w: g, h: rise + top, aw: g - r * 0.72, spring: 0.02, rise, depth: r, n: 8, back: false, sides: false });
  // each column takes its bricks from another part of the picture, or the wall would read as one stamp repeated
  for (let i = 0; i <= n; i++)
    k.tile('fort_brick', { ...column, uv: column.uv.map((v, j) => v + (j % 2 ? ((i * 7) % 10) * 0.3 : i * 1.2)) }, x - w / 2 + i * g, y, z);
  for (let i = 0; i < n; i++) k.tile('fort_brick', arch, x - w / 2 + (i + 0.5) * g, y + h - rise - top, z + r);
}

/**
 * Underside of a pointed vault, seen from below; runs from z back to z - depth.
 * It stops a hair short of the end: past it the curve turns back and the last normal would point into the wall.
 */
export const vault = (aw, spring, rise, depth) =>
  sheet(
    (u, v) => {
      const t = Math.sin((0.5 - u * 0.998) * Math.PI);
      return [(t * aw) / 2, spring + rise * archCurve(t), -v * depth];
    },
    22,
    1,
    aw * 1.55,
    depth,
  );

/** Ring of brick along the edge of a pointed arch. */
export function archRing(k, name, aw, spring, rise, r, x, y, z) {
  const pts = [[-aw / 2, 0, 0]];
  for (let i = 0; i <= 20; i++) {
    const t = Math.sin((i / 20 - 0.5) * Math.PI);
    pts.push([(t * aw) / 2, spring + rise * archCurve(t), 0]);
  }
  pts.push([aw / 2, 0, 0]);
  k.tile(name, tube(pts, r, 7), x, y, z);
}

/** Surface around an arched opening, a little in front of the wall. */
export const surround = (k, name, { w, h, aw, spring, rise, depth = 0.06 }, x, y, z) =>
  k.tile(name, archWall({ w, h, aw, spring, rise, depth, back: false }), x, y, z);

/** Low brick dome with a smoke hole. */
export function lowDome(k, x, y, z, r) {
  const prof = [];
  for (let i = 0; i <= 9; i++) {
    const a = (i / 9) * Math.PI * 0.44;
    prof.push([r * Math.cos(a), r * 0.62 * Math.sin(a)]);
  }
  k.tile('brick_roof', lathe(prof, 26), x, y, z);
  k.tile(
    'brick_plain',
    lathe(
      [
        [r * 0.26, 0],
        [r * 0.26, 0.2],
        [r * 0.19, 0.2],
        [r * 0.19, 0],
        [0, -0.02],
      ],
      14,
    ),
    x,
    y + r * 0.58,
    z,
  );
}

/**
 * Top of a mud wall: rounded over the edges and worn uneven by rain and hands. Middle of its near end at 0, 0, 0;
 * it runs `length` along -z. rise(d) lifts it with the ground.
 */
export function wornCap(w, length, rise = () => 0) {
  const wear = (d, k) => Math.sin(d * 1.7 + k) * 0.5 + Math.sin(d * 4.1 + k * 2.3) * 0.32 + Math.sin(d * 9.7 + k * 5.1) * 0.18;
  const across = 22,
    g = sheet(
      (u, v) => {
        const a = (0.002 + 0.996 * u) * Math.PI,
          d = v * length,
          side = -Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.3,
          edge = side < 0 ? 1 : 6;
        return [
          side * (w / 2 + 0.055 + 0.028 * wear(d, edge) - 0.1 * Math.exp(-28 * Math.sin(a))),
          rise(d) - 0.16 + (0.27 + 0.035 * wear(d, 3 + u * 2)) * Math.sin(a) ** 0.38,
          -d,
        ]; // the rim turns in and meets the wall
      },
      across,
      Math.max(1, Math.round(length / 0.3)),
      1,
      length,
    );
  // the points crowd at the edges, so the picture is laid by true distance over the first cross-section
  const run = [0];
  for (let i = 1; i <= across; i++) run.push(run[i - 1] + Math.hypot(g.p[i * 3] - g.p[i * 3 - 3], g.p[i * 3 + 1] - g.p[i * 3 - 2]));
  for (let i = 0; i < g.p.length / 3; i++) {
    g.uv[i * 2] = run[i % (across + 1)];
    if (g.n[i * 3 + 1] < 0) {
      g.n[i * 3 + 1] = 0;
      const l = Math.hypot(g.n[i * 3], g.n[i * 3 + 2]) || 1;
      g.n[i * 3] /= l;
      g.n[i * 3 + 2] /= l;
    } // no black line under the rim
  }
  return g;
}

/** Wall with a coping of tilted bricks; the middle of its foot is at x, y, z. */
export function parapet(k, w, h, d, x, y, z) {
  block(k, 'fort_brick', w, h - 0.12, d, x, y, z);
  block(k, 'brick_roof', w + 0.08, 0.12, d + 0.12, x, y + h - 0.12, z);
}
export { empty };

/** Walls that are only there for the camel: people step up and go in. */
export function camelOnly(k, x, z, w, d) {
  const p = k.f.point(x, 0, z);
  k.site.colliders.push({ type: 'box', x: p.x, z: p.z, w, d, rot: k.f.heading, stops: 'camel' });
}

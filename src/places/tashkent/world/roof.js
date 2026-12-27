import * as THREE from 'three/webgpu';
import { rod, tube } from '../../../world/bazaar/kit/shapes.js';
import { shift } from '../../../world/bazaar/kit/joinery.js';
import { MARKET } from '../layout.js';
import { WEST as TRADES_WEST } from './shops.js';

const { x0, x1, roof: H, yard } = MARKET;
const LONG = 1.75,
  WIDE = 2.05,
  REED = 0.05; // a mat: metres along its reeds, across them, and one bundle of reeds
const POLES = 1.47; // metres from one cross pole to the next
/** The part of the map that the light mask covers. */
export const MASK = { x0: x0 - 4, x1: x1 + 4, z0: -14, z1: 6, y: H + 0.12 };
const EAST = 4.25,
  WEST = -4.7;

/** Torn places, put where the sun then falls on something worth seeing: x, z, y of the thing lit, and the size of the tear. */
const LIT = [
  { x: 125.6, z: -0.9, y: 0, w: 1.1, l: 0.7 },
  { x: 116.5, z: -0.4, y: 0, w: 0.8, l: 1.0 },
  { x: 137.5, z: -0.7, y: 0, w: 0.9, l: 0.8 },
  { x: 142.5, z: -0.5, y: 0, w: 0.8, l: 0.8 },
  { x: 60.5, z: -0.8, y: 0, w: 1.0, l: 0.7 },
  { x: 85.5, z: -0.5, y: 0, w: 0.9, l: 0.8 },
  { x: 72.0, z: -0.9, y: 0, w: 0.7, l: 0.8 },
  { x: 105.4, z: -8.1, y: 1.2, w: 1.9, l: 1.2 },
  { x: 99.8, z: -9.8, y: 0.3, w: 1.6, l: 0.9 },
  { x: 96.4, z: -7.2, y: 1.3, w: 1.1, l: 1.4 },
  { x: 103.0, z: -3.0, y: 0, w: 1.3, l: 0.8 },
  // one over almost every open shop on the sunny side
  ...TRADES_WEST.flatMap((trade, i) =>
    ['shut', 'yard'].includes(trade)
      ? []
      : [
          {
            x: x1 - (i + 0.5) * MARKET.bay + (((i * 7) % 5) - 2) * 0.32,
            z: -3.35 + (i % 3) * 0.12,
            y: 0.75,
            w: 1.0 + ((i * 5) % 4) * 0.28,
            l: 0.7 + ((i * 3) % 4) * 0.12,
          },
        ],
  ),
];

/** Poles, purlins and reed mats over the street. Every mat is also written to site.mats, from which the light mask is drawn. */
export function buildRoof(site, sun) {
  const kx = sun.x / sun.y,
    kz = sun.z / sun.y; // how far a sunbeam moves sideways for each metre it falls
  const holes = LIT.map(({ x, z, y, w, l }) => ({ x: x + kx * (H - y), z: z + kz * (H - y), w, l }));
  const kits = new Map();
  const kitAt = (x) => {
    const i = Math.max(0, Math.min(4, Math.floor((x1 - x) / 23)));
    if (!kits.has(i)) kits.set(i, site.kit(`roof-${i}`, 0, 0, 0, `roof${i}`));
    return kits.get(i);
  };
  const westOf = (x) => (x > yard.x0 - 0.2 && x < yard.x1 + 0.2 ? yard.z - 0.3 : WEST);

  // cross poles, each a little crooked, resting on the east houses and on tall posts in the west
  for (let x = x0 + 0.5; x < x1; x += POLES) {
    const k = kitAt(x),
      r = k.rnd,
      w = westOf(x),
      n = w < -8 ? 7 : 4,
      bend = r.around(0, 0.1),
      east = EAST + 0.15,
      west = w - r.range(0.1, 0.6),
      pts = [];
    for (let q = 0; q <= n; q++) {
      const t = q / n;
      pts.push([x + Math.sin(t * Math.PI) * bend, H - 0.09 + r.around(0, 0.012), east + (west - east) * t]);
    }
    k.solid(
      tube(pts, (t) => 0.082 - 0.026 * t, 7),
      { layer: 'log', tint: r.pick([0xe8d8c0, 0xd8c4a8, 0xf4e8d4]), shift: shift(k) },
    );
  }
  for (let z = yard.z + 0.6; z < EAST; z += 0.86) {
    const inYard = z < WEST + 0.2,
      from = inYard ? yard.x0 : x0,
      to = inYard ? yard.x1 : x1;
    for (let x = from; x < to - 0.5;) {
      const k = kitAt(x),
        r = k.rnd,
        l = Math.min(r.range(4.2, 6.5), to - x),
        s = r.around(0, 0.05);
      k.solid(rod([x - 0.25, H + 0.015, z + s], [x + l + 0.2, H + 0.02, z - s], r.range(0.024, 0.036), 5), {
        layer: 'log',
        tint: 0xe0ccac,
        shift: shift(k),
      });
      x += l;
    }
  }

  for (let x = x0 + WIDE / 2 - 0.4; x < x1 + 0.6; x += WIDE * 0.97) {
    const k = kitAt(x),
      r = k.rnd,
      w = westOf(x),
      n = Math.round((EAST - w) / (LONG * 0.93)),
      late = Math.max(0, (x0 + 9 - x) / 9);
    for (let j = 0; j < n; j++) {
      if (r.chance(0.03 + late * 0.2)) continue; // blown away; more of them near the open end
      const slip = r.chance(0.2) ? r.around(0, 0.3) : r.around(0, 0.05);
      mat(
        k,
        x + r.around(0, 0.1),
        EAST - 0.1 - ((j + 0.5) * (EAST - w)) / n + slip,
        r.around(0, 0.035) + (r.chance(0.1) ? r.around(0, 0.12) : 0),
        j % 2 ? 0.05 : 0.075,
      );
    }
  }

  function mat(k, cx, cz, yaw, up) {
    const r = k.rnd,
      count = Math.round(WIDE / REED),
      c = Math.cos(yaw),
      n = Math.sin(yaw);
    // the tears that touch this mat, in its own axes: u across the reeds, v along them
    const own = holes
      .map((h) => {
        const dx = h.x - cx,
          dz = h.z - cz;
        return { u: dx * c - dz * n, v: dx * n + dz * c, w: h.w / 2, l: h.l / 2 };
      })
      .filter((h) => Math.abs(h.u) < WIDE && Math.abs(h.v) < LONG);
    if (r.chance(0.3)) own.push({ u: r.around(0, WIDE / 2), v: r.around(0, LONG / 2), w: r.range(0.05, 0.2), l: r.range(0.12, 0.42) });
    const shape = { p: [], n: [], uv: [], i: [] },
      runs = [];
    for (let i = 0; i < count; i++) {
      const u0 = (i / count - 0.5) * WIDE,
        u1 = u0 + WIDE / count,
        mid = (u0 + u1) / 2;
      let parts = [[-LONG / 2 - r.range(-0.02, 0.05), LONG / 2 + r.range(-0.02, 0.05)]];
      if (r.chance(0.012)) continue; // a bundle has dropped out
      for (const h of own) {
        const t = (mid - h.u) / h.w;
        if (Math.abs(t) > 1) continue;
        const half = h.l * Math.sqrt(1 - t ** 4),
          a = h.v - half + r.around(0, 0.07),
          b = h.v + half + r.around(0, 0.07);
        parts = parts.flatMap(([s, e]) =>
          [
            [s, Math.min(e, a)],
            [Math.max(s, b), e],
          ].filter(([s2, e2]) => e2 - s2 > 0.04),
        );
      }
      for (const [v0, v1] of parts) {
        runs.push([u0, u1, v0, v1]);
        strip(shape, u0, u1 + 0.002, v0, v1, cx + cz);
      }
    }
    k.cloth(
      shape,
      { layer: 'mat', tint: r.pick([0xffffff, 0xf0e2c4, 0xe4d2ac, 0xfff4dc]), shift: shift(k), sway: 0.03 },
      cx,
      H + up,
      cz,
      yaw,
    );
    site.mats.push({ x: cx, z: cz, yaw, runs });
    // broken reeds hang from the edges of a tear
    const m = k.within(cx, H + up, cz, yaw);
    for (const h of own)
      if (h.w > 0.25)
        for (let q = r.int(5, 10); q--;) {
          const u = h.u + r.around(0, h.w),
            end = r.chance(0.5) ? 1 : -1,
            v = h.v + end * h.l;
          if (Math.abs(u) > WIDE / 2 || Math.abs(v) > LONG / 2) continue;
          const d = r.range(0.12, 0.45),
            lean = r.around(0, 0.12);
          m.solid(
            tube(
              [
                [u, 0, v],
                [u + lean * 0.4, -d * 0.45, v - end * 0.05],
                [u + lean, -d, v - end * 0.14],
              ],
              0.007,
              4,
            ),
            { layer: 'mat', tint: 0xf0dcb0, sway: 0.12 },
          );
        }
  }
}

function strip(g, u0, u1, v0, v1, seed) {
  const k = g.p.length / 3,
    sag = (v) => Math.sin((v / LONG + 0.5) * Math.PI * 2 + seed) * 0.012;
  for (const [u, v] of [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ]) {
    g.p.push(u, sag(v), v);
    g.n.push(0, 1, 0);
    g.uv.push(u, v);
  }
  g.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
}

/** The roof seen from above as a picture: white where the sun comes through. Beams and motes read it. */
export function drawMask(mats, size) {
  const w = size,
    h = Math.round(size * 0.16),
    g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  const sx = w / (MASK.x1 - MASK.x0),
    sz = h / (MASK.z1 - MASK.z0),
    px = (x) => (x - MASK.x0) * sx,
    pz = (z) => (z - MASK.z0) * sz;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff';
  g.fillRect(px(x0 - 0.2), pz(WEST), (x1 - x0 + 0.4) * sx, (EAST - WEST) * sz);
  g.fillRect(px(yard.x0), pz(yard.z), (yard.x1 - yard.x0) * sx, (WEST - yard.z) * sz);
  g.fillStyle = '#000';
  for (const { x, z, yaw, runs } of mats) {
    const c = Math.cos(yaw),
      n = Math.sin(yaw); // the same turn as a frame's: u goes to (c, -n), v to (n, c)
    g.setTransform(c * sx, -n * sz, n * sx, c * sz, px(x), pz(z));
    for (const [u0, u1, v0, v1] of runs) g.fillRect(u0, v0, u1 - u0 + 0.01, v1 - v0);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (let x = x0 + 0.5; x < x1; x += POLES) g.fillRect(px(x - 0.07), 0, 0.14 * sx, h);
  const from = g.getImageData(0, 0, w, h).data,
    data = new Uint8Array(w * h);
  for (let i = 0; i < data.length; i++) data[i] = from[i * 4];
  const t = new THREE.DataTexture(data, w, h, THREE.RedFormat);
  Object.assign(t, {
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    unpackAlignment: 1,
    anisotropy: 16,
    needsUpdate: true,
  });
  return t;
}

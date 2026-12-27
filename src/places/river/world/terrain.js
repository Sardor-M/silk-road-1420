import * as THREE from 'three/webgpu';
import { LAYOUT } from '../layout.js';
import { fbm, lerp, smoothstep, clamp01 } from '../../../world/landscape/noise.js';
import { worn } from './paths.js';
import { height, intoRiver, isNorth, reeds, toTrack } from './plan.js';

/**
 * One mesh for the whole land: 1 m cells where the player rides, growing outward to the horizon.
 * heightAt reads the corners and triangles that are drawn, so feet stand exactly on the surface.
 */
const { minX, maxX, minZ, maxZ } = LAYOUT.playable;
const FINE = { x0: minX - 3, x1: maxX + 3, z0: minZ - 3, z1: maxZ + 5 },
  REACH = 10500,
  GROW = 1.13;
/** Silty water hides anything deeper. */
const SEEN_BED = -1.7;

function axis(a, b) {
  const out = [];
  for (let v = a; v <= b; v++) out.push(v);
  for (let v = b, s = 1; v < b + REACH;) {
    s *= GROW;
    v += s;
    out.push(v);
  }
  for (let v = a, s = 1; v > a - REACH;) {
    s *= GROW;
    v -= s;
    out.unshift(v);
  }
  return Float32Array.from(out);
}

export function createTerrain() {
  const X = axis(FINE.x0, FINE.x1),
    Z = axis(FINE.z0, FINE.z1),
    nx = X.length,
    nz = Z.length;
  const i0 = X.indexOf(FINE.x0),
    j0 = Z.indexOf(FINE.z0);
  const H = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = height(X[i], Z[j]);

  function heightAt(x, z) {
    const gx = x - FINE.x0,
      gz = z - FINE.z0,
      i = Math.floor(gx),
      j = Math.floor(gz);
    if (i < 0 || j < 0 || x >= FINE.x1 || z >= FINE.z1) return height(x, z);
    const u = gx - i,
      v = gz - j,
      k = (j + j0) * nx + i + i0,
      a = H[k],
      b = H[k + 1],
      c = H[k + nx],
      d = H[k + nx + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  return { heightAt, ground: () => groundGeometry(X, Z, H), water: () => waterGeometry(X, Z, H) };
}

/** Triangles of the cells that `keep` wants, and only the corners they use. write: [name, size, (i, j, k) => numbers]. */
function pick(X, Z, H, keep, write) {
  const nx = X.length,
    nz = Z.length,
    map = new Int32Array(nx * nz).fill(-1),
    index = [];
  let count = 0;
  const at = (k) => (map[k] < 0 ? (map[k] = count++) : map[k]);
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i,
        b = a + 1,
        c = a + nx,
        d = c + 1;
      if (!keep(H[a], H[b], H[c], H[d])) continue;
      const [A, B, C, D] = [a, b, c, d].map(at);
      index.push(A, C, B, B, C, D);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, size, corner] of write) {
    const data = new Float32Array(count * size);
    map.forEach((to, k) => {
      if (to >= 0) data.set(corner(k % nx, Math.floor(k / nx), k), to * size);
    });
    g.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  g.setIndex(index);
  return g;
}

/**
 * What the ground is made of. x: 0 river sand, 1 dark silt with plant litter. y: how much people and animals walk here.
 * z: how thickly reeds hide it from above.
 */
function soilAt(x, z, h) {
  const r = toTrack(x, z),
    under = reeds(x, z, h, r),
    high = smoothstep(0.35, 0.8, h) * (isNorth(x, z) ? 0.45 : 0.75);
  // beyond the last cells of a metre the map is too coarse for single beds
  const plain = (isNorth(x, z) ? 0.42 : 0.3) * smoothstep(5, 26, r) * smoothstep(0.1, 0.4, h);
  const outside = smoothstep(5, 60, Math.max(minX - x, x - maxX, minZ - z, z - maxZ));
  const camp = smoothstep(34, 12, Math.hypot(x - LAYOUT.landing.x, (z - LAYOUT.landing.z) * 1.4));
  return [
    clamp01(0.8 * under + high + 0.5 * fbm(x / 15, z / 15, 2, 21)),
    clamp01(worn(x, z) + smoothstep(4.5, 1.2, r) + 0.85 * camp + 0.25 * fbm(x / 7, z / 7, 2, 25)),
    lerp(Math.max(under, plain), plain, outside),
  ];
}

function groundGeometry(X, Z, H) {
  const nx = X.length,
    nz = Z.length,
    n = new THREE.Vector3();
  const inX = (i) => Math.min(nx - 1, Math.max(0, i)),
    inZ = (j) => Math.min(nz - 1, Math.max(0, j));
  const h = (i, j) => H[inZ(j) * nx + inX(i)];
  const slopeX = (i, j) => (h(i - 1, j) - h(i + 1, j)) / (X[inX(i + 1)] - X[inX(i - 1)]);
  const slopeZ = (i, j) => (h(i, j - 1) - h(i, j + 1)) / (Z[inZ(j + 1)] - Z[inZ(j - 1)]);
  return pick(X, Z, H, (...c) => Math.max(...c) > SEEN_BED, [
    ['position', 3, (i, j, k) => [X[i], H[k], Z[j]]],
    ['normal', 3, (i, j) => n.set(slopeX(i, j), 1, slopeZ(i, j)).normalize().toArray()],
    ['soil', 3, (i, j, k) => soilAt(X[i], Z[j], H[k])],
  ]);
}

function waterGeometry(X, Z, H) {
  return pick(X, Z, H, (...c) => Math.min(...c) < 0.02, [
    ['position', 3, (i, j) => [X[i], 0, Z[j]]],
    // depth, and how freely the water runs: slack at the edges and in the side channels
    ['deep', 2, (i, j, k) => [-H[k], smoothstep(-2, 22, intoRiver(X[i], Z[j]))]],
  ]);
}

import * as THREE from 'three/webgpu';
import { fbm, noise2, smoothstep, clamp01, lerp } from './noise.js';
import { CHANNEL, FOOTPRINTS, TRACKS, toRect, toSquareEdge, inStreet } from './plan.js';

/**
 * The ground the player can reach: a grid of 1 m cells, left out where the water channel lies.
 * heightAt reads the same corner heights and the same two triangles per cell that are drawn,
 * so feet always stand exactly on the visible surface.
 */
const X0 = -76,
  Z0 = -8,
  NX = 152,
  NZ = 262;
const COLS = NX + 1;
const used = (cx, cz) => {
  if (cx + 0.5 > CHANNEL.x0 && cx + 0.5 < CHANNEL.x1 && cz + 0.5 > CHANNEL.z0 && cz + 0.5 < CHANNEL.z1) return false;
  return cz < 109 || (cx >= -54 && cx < -30);
};

/** Gentle relief: at most 12 cm, and flat against every wall. */
function relief(x, z) {
  const { madrasa, khanaqah, caravanserai, channel } = FOOTPRINTS;
  let room = smoothstep(9, 34, z) * smoothstep(0, 9, toSquareEdge(x, z));
  room *=
    smoothstep(0.6, 9, toRect(x, z, khanaqah)) * smoothstep(0.6, 9, toRect(x, z, caravanserai)) * smoothstep(1, 7, toRect(x, z, channel));
  room *= 1 - inStreet(x, z);
  const swell = 0.5 + 0.62 * fbm(x / 21, z / 21, 3, 3) + 0.16 * noise2(x / 4.3, z / 4.3, 9);
  const small = 0.006 * noise2(x / 5, z / 5, 5) * smoothstep(0.3, 3, toRect(x, z, madrasa));
  return clamp01(swell) * 0.12 * room + small;
}

function trackPoints(points) {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'centripetal',
  );
  return curve.getSpacedPoints(Math.round(curve.getLength() / 2));
}

/** Signed distance to a curve, and the distance travelled along it. */
function alongTrack(points, x, z, out) {
  let best = Infinity;
  for (let i = 0, run = 0; i < points.length - 1; i++) {
    const a = points[i],
      b = points[i + 1];
    const dx = b.x - a.x,
      dz = b.z - a.z,
      len = Math.hypot(dx, dz);
    const t = clamp01(((x - a.x) * dx + (z - a.z) * dz) / (len * len));
    const ox = x - a.x - dx * t,
      oz = z - a.z - dz * t,
      d = ox * ox + oz * oz;
    if (d < best) {
      best = d;
      out.side = Math.sign(ox * dz - oz * dx) * Math.sqrt(d);
      out.along = run + t * len;
    }
    run += len;
  }
  return out;
}

export function createTerrain() {
  const count = COLS * (NZ + 1);
  const height = new Float32Array(count);
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) height[j * COLS + i] = relief(X0 + i, Z0 + j);

  function gridHeight(x, z) {
    const gx = x - X0,
      gz = z - Z0,
      i = Math.floor(gx),
      j = Math.floor(gz);
    if (i < 0 || j < 0 || i >= NX || j >= NZ) return 0;
    const u = gx - i,
      v = gz - j,
      k = j * COLS + i;
    const a = height[k],
      b = height[k + 1],
      c = height[k + COLS],
      d = height[k + COLS + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

  function heightAt(x, z) {
    if (x > CHANNEL.x0 - 0.35 && x < CHANNEL.x1 + 0.35 && z > CHANNEL.z0 && z < CHANNEL.z1) {
      for (const b of CHANNEL.bridges) if (Math.abs(z - b.z) < b.width / 2) return bridgeHeight(x, gridHeight(x, z));
      if (x > CHANNEL.x0 && x < CHANNEL.x1) return CHANNEL.kerbTop;
    }
    return gridHeight(x, z);
  }

  return { heightAt, geometry: () => buildGeometry(height) };
}

/** The bridge slabs have a short ramp on both sides. */
function bridgeHeight(x, ground = 0) {
  const out = Math.max(CHANNEL.x0 - x, x - CHANNEL.x1, 0) / 0.35;
  return lerp(CHANNEL.bridgeTop, ground, clamp01(out));
}

function buildGeometry(height) {
  const count = COLS * (NZ + 1);
  const position = new Float32Array(count * 3),
    normal = new Float32Array(count * 3);
  const zone = new Float32Array(count * 4),
    trackA = new Float32Array(count * 4),
    trackB = new Float32Array(count * 2);
  const tracks = TRACKS.map(trackPoints),
    hit = { side: 0, along: 0 },
    n = new THREE.Vector3();
  const h = (i, j) => height[Math.min(NZ, Math.max(0, j)) * COLS + Math.min(NX, Math.max(0, i))];

  for (let j = 0; j <= NZ; j++)
    for (let i = 0; i <= NX; i++) {
      const k = j * COLS + i,
        x = X0 + i,
        z = Z0 + j;
      position.set([x, height[k], z], k * 3);
      n.set(h(i - 1, j) - h(i + 1, j), 2, h(i, j - 1) - h(i, j + 1))
        .normalize()
        .toArray(normal, k * 3);

      let near = 99;
      tracks.forEach((points, t) => {
        alongTrack(points, x, z, hit);
        near = Math.min(near, Math.abs(hit.side));
        const [target, at] = t < 2 ? [trackA, k * 4 + t * 2] : [trackB, k * 2];
        target[at] = hit.side;
        target[at + 1] = hit.along;
      });
      const street = inStreet(x, z),
        water = toRect(x, z, FOOTPRINTS.channel);
      const wall = Math.min(toSquareEdge(x, z), z + 3, toRect(x, z, FOOTPRINTS.khanaqah));
      const traffic = clamp01(
        0.55 * smoothstep(9, 1, near) + 0.75 * street + 0.45 * smoothstep(30, 12, z) + 0.35 + 0.5 * fbm(x / 13, z / 13, 2, 21),
      );
      const drift = clamp01(
        0.42 + 1.0 * fbm(x / 17, z / 11, 3, 33) + 0.6 * smoothstep(5, 0, wall) - 0.45 * street - 0.35 * smoothstep(5, 0, near),
      );
      const brick =
        smoothstep(17.5, 9.5, z + 3.4 * fbm(x / 7, z / 7, 3, 41)) * smoothstep(43, 36, Math.abs(x) + 3 * noise2(z / 4, x / 6, 43));
      // the channel seeps all along, but water stands only here and there
      const seeping = clamp01(0.94 + 0.2 * noise2(x / 4, z / 7, 52));
      const damp = seeping * smoothstep(3.6, 0.6, water + 1.2 * noise2(x / 2.1, z / 2.1, 51));
      zone.set([drift, traffic, brick, damp], k * 4);
    }

  const index = [];
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
      if (!used(X0 + i, Z0 + j)) continue;
      const a = j * COLS + i,
        b = a + 1,
        c = a + COLS,
        d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('zone', new THREE.BufferAttribute(zone, 4));
  g.setAttribute('trackA', new THREE.BufferAttribute(trackA, 4));
  g.setAttribute('trackB', new THREE.BufferAttribute(trackB, 2));
  g.setIndex(index);
  return compact(g);
}

/** Drops the corners no triangle uses. */
function compact(g) {
  const old = g.index.array,
    map = new Map(),
    order = [];
  const index = Array.from(old, (v) => {
    let k = map.get(v);
    if (k === undefined) {
      k = order.length;
      map.set(v, k);
      order.push(v);
    }
    return k;
  });
  for (const [name, a] of Object.entries(g.attributes)) {
    const out = new Float32Array(order.length * a.itemSize);
    order.forEach((v, k) => out.set(a.array.subarray(v * a.itemSize, (v + 1) * a.itemSize), k * a.itemSize));
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  g.setIndex(index);
  return g;
}

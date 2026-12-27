import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { driftGeometry } from '../../../nature/ground/drifts.js';
import { createGroundMaterial, loadGroundTextures } from '../../../world/landscape/groundMaterial.js';
import { fbm, noise2, smoothstep, clamp01 } from '../../../world/landscape/noise.js';
import { BACK, COURT, GATE, INN } from '../layout.js';
import { FORECOURT, ROADSIDE_WELL } from './camps.js';
import { IWAN, WELL, floorAt } from './plan.js';
import { besideDetour, besideRoad, outside, relief, toCamp } from './relief.js';
import { loadPlain } from './surfaces/plain-map.js';
import { moonlitPlain } from './surfaces/plain.js';

/** Grid lines 1 m apart where people go, 2 m where the land still shows its shape, then further and further apart. */
function lines(from, to, reach) {
  const list = [];
  for (let v = from; v <= to + 1e-6; v += 1) list.push(v);
  for (let step = 1, a = from, b = to; b < 2600; step = b - to < reach ? 2 : step * 1.14) {
    a -= step;
    b += step;
    list.unshift(a);
    list.push(b);
  }
  return list;
}
const XS = lines(-46, 40, 84),
  ZS = lines(-262, 12, 60);
function cell(list, v) {
  let lo = 0,
    hi = list.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (list[m] <= v) lo = m;
    else hi = m;
  }
  return lo;
}

/** Distance to a straight stretch from a to b. */
function toLine(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax,
    dz = bz - az,
    t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

/** Worn brick in the court: along the walls, from the gate to the great arch, and around the well. */
function pavedAt(x, z, inn, court, walls) {
  if (inn > 0.5) return 0;
  if (!court) return 1;
  const ragged = 1.8 * fbm(x / 5, z / 5, 2, 41);
  const edge = smoothstep(5.2, 2.6, walls + ragged),
    path = toLine(x, z, [0, COURT.east], [IWAN.x, COURT.west + 7]);
  const well = Math.hypot(x - WELL.x, z - WELL.z);
  return clamp01(Math.max(edge, smoothstep(2.8, 1.3, path + ragged * 0.6), smoothstep(4.6, 3.2, well + ragged)));
}

/** Drifted dust, traffic, brick and damp at a point, as the ground material wants them. */
function zoneAt(x, z, road) {
  const inn = outside(x, z, INN),
    court = outside(x, z, COURT) === 0;
  const walls = court ? Math.min(COURT.north - x, x - COURT.south, COURT.east - z, z - COURT.west) : inn;
  const camp = toCamp(x, z),
    detour = besideDetour(x, z).distance;
  const busy =
    0.95 * smoothstep(6, 1, road.distance) +
    0.75 * smoothstep(14, 2, inn) +
    0.6 * smoothstep(3, -6, camp) +
    0.5 * smoothstep(3, 0.5, detour);
  const traffic = clamp01(busy + 0.1 + 0.4 * fbm(x / 13, z / 13, 2, 21));
  const blown = 0.36 + 0.9 * fbm(x / 17, z / 11, 3, 33) + 0.55 * smoothstep(4, 0, walls) - 0.5 * smoothstep(6, 1, road.distance);
  const drift = clamp01(blown - 0.25 * smoothstep(2, -6, camp));
  const paved = pavedAt(x, z, inn, court, walls);
  const well = Math.min(...[WELL, ROADSIDE_WELL].map((w) => Math.hypot(x - w.x, z - w.z)));
  return [drift * (paved ? 0.6 : 1), traffic, paved, smoothstep(3.4, 1.2, well + noise2(x / 1.3, z / 1.3, 51) * 0.8)];
}

export function createGround() {
  const nx = XS.length,
    nz = ZS.length,
    height = new Float32Array(nx * nz);
  ZS.forEach((z, j) =>
    XS.forEach((x, i) => {
      height[j * nx + i] = relief(x, z).height;
    }),
  );

  function groundAt(x, z) {
    const i = cell(XS, x),
      j = cell(ZS, z),
      k = j * nx + i;
    const u = clamp01((x - XS[i]) / (XS[i + 1] - XS[i])),
      v = clamp01((z - ZS[j]) / (ZS[j + 1] - ZS[j]));
    const a = height[k],
      b = height[k + 1],
      c = height[k + nx],
      d = height[k + nx + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  const heightAt = (x, z) => floorAt(x, z) ?? groundAt(x, z);

  function normalAt(i, j, out) {
    const at = (a, b) => height[b * nx + a],
      w = Math.max(0, i - 1),
      e = Math.min(nx - 1, i + 1),
      n = Math.max(0, j - 1),
      s = Math.min(nz - 1, j + 1);
    return out.set((at(w, j) - at(e, j)) / (XS[e] - XS[w]), 1, (at(i, n) - at(i, s)) / (ZS[s] - ZS[n])).normalize();
  }

  function geometry() {
    const data = { position: [], normal: [], zone: [], trackA: [], trackB: [] },
      index = [],
      up = new THREE.Vector3();
    ZS.forEach((z, j) =>
      XS.forEach((x, i) => {
        const k = j * nx + i,
          near = Math.abs(x) < 130 && z < 80 && z > -430;
        // the sign has to stay the same on each side of a way, or a thin track would appear where the value crosses zero
        const road = near ? besideRoad(x, z) : { distance: 99, side: x > 0 ? -99 : 99, along: z },
          detour = near ? besideDetour(x, z) : { side: x > -9 ? -99 : 99, along: z };
        data.position.push(x, height[k], z);
        data.normal.push(...normalAt(i, j, up));
        data.zone.push(...zoneAt(x, z, road));
        // two cart tracks that part and meet again; they end at the gate
        const wander = 1.5 + 0.5 * Math.sin(road.along / 31),
          end = outside(x, z, INN) > 4 ? 0 : 50 * Math.sign(road.side);
        data.trackA.push(road.side - wander + end, road.along, road.side + wander + 0.4 * Math.sin(road.along / 17) + end, road.along);
        data.trackB.push(detour.side + (z > -43 || z < -139 ? 50 * Math.sign(detour.side) : 0), detour.along);
        if (i < nx - 1 && j < nz - 1) index.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
      }),
    );
    const g = new THREE.BufferGeometry();
    const sizes = { position: 3, normal: 3, zone: 4, trackA: 4, trackB: 2 };
    for (const [name, size] of Object.entries(sizes)) g.setAttribute(name, new THREE.Float32BufferAttribute(data[name], size));
    g.setIndex(index);
    return g;
  }
  return { heightAt, geometry };
}

/** Where the wind has laid dust against the walls. */
function drifts(heightAt) {
  const { north, south, east, west } = INN,
    { fold } = FORECOURT,
    out = 0.62;
  return driftGeometry(
    [
      {
        points: [
          [GATE.half + 0.4, east + out],
          [north, east + out],
        ],
        side: 1,
        wide: 1.3,
        high: 0.3,
      },
      {
        points: [
          [south, east + out],
          [-GATE.half - 0.4, east + out],
        ],
        side: 1,
        wide: 1.3,
        high: 0.3,
      },
      {
        points: [
          [north + out, east],
          [north + out, west],
        ],
        side: 1,
        wide: 1.6,
        high: 0.42,
      },
      {
        points: [
          [south - out, west],
          [south - out, east],
        ],
        side: 1,
        wide: 1.6,
        high: 0.42,
      },
      {
        points: [
          [north, west - out],
          [BACK.x + BACK.half + 0.3, west - out],
        ],
        side: 1,
        wide: 1.2,
        high: 0.3,
      },
      {
        points: [
          [BACK.x - BACK.half - 0.3, west - out],
          [south, west - out],
        ],
        side: 1,
        wide: 1.2,
        high: 0.3,
      },
      {
        points: [
          [fold.x0, fold.z1 + 0.2],
          [fold.x1, fold.z1 + 0.2],
        ],
        side: 1,
        wide: 0.6,
        high: 0.16,
      },
      {
        points: [
          [COURT.south + 0.02, COURT.west],
          [COURT.south + 0.02, COURT.east],
        ],
        side: 1,
        wide: 0.5,
        high: 0.09,
      },
    ],
    heightAt,
  );
}

export async function createGroundMesh(ctx, ground, { lit, mirror, nightLevel }) {
  const [textures, plain] = await Promise.all([loadGroundTextures(ctx.assets, ctx.quality.detail), loadPlain()]);
  const soil = moonlitPlain(createGroundMaterial(textures, ctx.sky), textures.tiles, plain, nightLevel);
  const material = mirror(lit(soil));
  const swept = drifts(ground.heightAt),
    land = ground.geometry();
  const mesh = new THREE.Mesh(mergeGeometries([land, swept].map((g) => (g.index ? g : g.toNonIndexed()))), material);
  mesh.name = 'inn-ground';
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

import * as THREE from 'three/webgpu';
import { min, mix, positionWorld, smoothstep as step, texture, vec2 } from 'three/tsl';
import { LAYOUT } from '../layout.js';
import { bedAt, beltAt, ditchAt, pathAt, reliefAt, saltAt } from './forms.js';
import { onRoad } from './plan.js';
import { fbm, noise2, smoothstep, clamp01, lerp } from '../../../world/landscape/noise.js';

/**
 * The shape of the land. Near the road it is an even grid of 3 m cells; heightAt reads the same corners and the same
 * two triangles that are drawn, so feet stand on the visible ground. Beyond it the cells grow, out to the horizon.
 */
const CELL = 3,
  X0 = -300,
  Z0 = -960,
  NX = 200,
  NZ = 400,
  COLS = NX + 1,
  ROWS = NZ + 1;
/** A coarse map of the large shapes, for the plain beyond the grid. */
const WIDE = { cell: 16, count: 256, x: -2048, z: -2400 };
/** Metres over which the grid gives way to the coarse map. */
const RIM = 30;
const { cistern, camp, kurgans, farTrack } = LAYOUT;
/** Metres to the way of the far caravan. */
function toRise(x, z) {
  let best = 1e9;
  for (let i = 1; i < farTrack.length; i++) {
    const [ax, az] = farTrack[i - 1],
      dx = farTrack[i][0] - ax,
      dz = farTrack[i][1] - az,
      t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

/** Where the felt for kurash lies, see src/game/jobs/steppe.js. */
const wrestlers = { x: -7, z: -46 };

/** 1 where feet and hooves keep the ground bare: round the cistern, the tent and the wrestlers' felt. */
function yardAt(x, z) {
  const ragged = noise2(x / 9, z / 9, 77);
  const well = 1 - smoothstep(11, 24, Math.hypot(x - cistern.x + 6, (z - cistern.z) * 0.9) + 5 * ragged);
  const tent = 1 - smoothstep(5, 13, Math.hypot(x - camp.x + 3, z - camp.z) + 3 * ragged);
  const ring = 1 - smoothstep(3.7, 6, Math.hypot(x - wrestlers.x, z - wrestlers.z) + ragged);
  return Math.max(well, tent * 0.9, ring);
}

const CAMP_HEIGHT = 0.35;
function shape(x, z, side, flat) {
  const far = Math.max(0, Math.hypot(x, z + 350) - 420);
  let h = 2.3 * fbm(x / 170, z / 170, 3, 3) + 0.55 * fbm(x / 38, z / 38, 3, 5);
  h *= lerp(1, 0.45, smoothstep(30, 4, Math.abs(side)));
  h += reliefAt(x, z);
  h = lerp(h, -0.9 + 0.05 * noise2(x / 21, z / 21, 8), flat);
  const yard = smoothstep(42, 19, Math.hypot(x - cistern.x, z - cistern.z));
  h = lerp(h, 0, yard);
  h = lerp(h, CAMP_HEIGHT, 1 - smoothstep(6, 19, Math.hypot(x - camp.x, z - camp.z)));
  h = lerp(h, 4.6 + 0.3 * h, smoothstep(62, 3, toRise(x, z)));
  for (const k of kurgans) {
    const d = Math.hypot(x - k.x, z - k.z) / k.r;
    if (d < 1) h += k.h * (1 - d * d) ** 1.6 * (0.94 + 0.12 * noise2(x / 9, z / 9, 13));
  }
  return h + smoothstep(0, 5000, far) * (16 + 42 * fbm(x / 1300, z / 1300, 4, 23)) - (far * far) / 1.2e7;
}

/** Four numbers for every corner of a grid, as a picture that the materials read. */
function picture(numbers, wide, high) {
  const t = new THREE.DataTexture(
    Uint16Array.from(numbers, (v) => THREE.DataUtils.toHalfFloat(v)),
    wide,
    high,
    THREE.RGBAFormat,
    THREE.HalfFloatType,
  );
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Salt, dry bed, moist bank and saxaul of the whole plain. */
function wideForms() {
  const { cell, count, x: x0, z: z0 } = WIDE,
    numbers = new Float32Array(count * count * 4);
  for (let j = 0; j < count; j++)
    for (let i = 0; i < count; i++) {
      const x = x0 + i * cell,
        z = z0 + j * cell,
        edge = smoothstep(0, 12, Math.min(i, j, count - 1 - i, count - 1 - j)),
        { bed, bank } = bedAt(x, z);
      numbers.set(
        [saltAt(x, z), bed, Math.max(bank, ditchAt(x, z)), beltAt(x, z)].map((v) => v * edge),
        (j * count + i) * 4,
      );
    }
  return picture(numbers, count, count);
}

export function createLand() {
  const height = new Float32Array(COLS * ROWS),
    map = new Float32Array(COLS * ROWS * 4),
    forms = new Float32Array(map.length);
  for (let j = 0; j < ROWS; j++)
    for (let i = 0; i < COLS; i++) {
      const x = X0 + i * CELL,
        z = Z0 + j * CELL,
        k = j * COLS + i,
        { side } = onRoad(x, z);
      const rim = smoothstep(0, RIM, Math.min(i, j, NX - i, NZ - j) * CELL),
        flat = saltAt(x, z) * rim,
        { bed, bank } = bedAt(x, z);
      height[k] = shape(x, z, side, flat);
      const bare = Math.max(yardAt(x, z), 1 - smoothstep(3, 8, toRise(x, z)), pathAt(x, z) * 0.85, bed * 0.7);
      map.set([height[k], Math.max(-60, Math.min(60, side)), flat, bare], k * 4);
      forms.set([0, bed * rim, Math.max(bank, ditchAt(x, z)) * rim, beltAt(x, z) * rim], k * 4);
    }

  /** Height, metres beside the road, salt and bare ground, for anything that grows or blows over the ground. */
  const mapTexture = picture(map, COLS, ROWS),
    formsNear = picture(forms, COLS, ROWS),
    formsWide = wideForms();
  const at = (p) => p.sub(vec2(X0, Z0)).div(CELL).add(0.5).div(vec2(COLS, ROWS));

  function heightAt(x, z) {
    const gx = (x - X0) / CELL,
      gz = (z - Z0) / CELL,
      i = Math.floor(gx),
      j = Math.floor(gz);
    if (i < 0 || j < 0 || i >= NX || j >= NZ) return shape(x, z, 60, 0);
    const u = gx - i,
      v = gz - j,
      k = j * COLS + i,
      a = height[k],
      b = height[k + 1],
      c = height[k + COLS],
      d = height[k + COLS + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  /** Metres beside the road, salt and yard at the nearest corner of the grid. */
  function mapAt(x, z) {
    const i = Math.max(0, Math.min(NX, Math.round((x - X0) / CELL))),
      j = Math.max(0, Math.min(NZ, Math.round((z - Z0) / CELL)));
    const k = (j * COLS + i) * 4;
    return { side: map[k + 1], salt: map[k + 2], yard: map[k + 3] };
  }
  return {
    heightAt,
    mapTexture,
    mapAt,
    /** The map in a material: at a node of world x and z, or under the pixel. `level` for use in positionNode. */
    read: (p = positionWorld.xz) => texture(mapTexture, at(p)),
    /** Salt beyond the map, dry bed, moist bank and saxaul, as far as the eye goes. */
    forms: (p = positionWorld.xz) => {
      const from = p.sub(vec2(X0, Z0)),
        to = vec2(NX, NZ).mul(CELL).sub(from),
        inside = step(0, RIM, min(min(from.x, from.y), min(to.x, to.y))),
        wide = texture(formsWide, p.sub(vec2(WIDE.x, WIDE.z)).div(WIDE.cell).add(0.5).div(WIDE.count));
      return mix(wide, texture(formsNear, at(p)), inside);
    },
    readLevel: (p) => texture(mapTexture, at(p)).level(0),
    geometry: () => buildGeometry(heightAt),
  };
}

/** Lines of the grid along one axis: even in the middle, then wider and wider. */
function lines(from, count) {
  const out = Array.from({ length: count + 1 }, (_, i) => from + i * CELL),
    end = out.at(-1),
    before = [],
    after = [];
  for (let step = CELL * 1.3, far = 0; far < 11000; step *= 1.19) {
    far += step;
    before.unshift(from - far);
    after.push(end + far);
  }
  return [...before, ...out, ...after];
}

function buildGeometry(heightAt) {
  const xs = lines(X0, NX),
    zs = lines(Z0, NZ),
    cols = xs.length,
    position = new Float32Array(cols * zs.length * 3),
    normal = new Float32Array(position.length),
    n = new THREE.Vector3();
  zs.forEach((z, j) =>
    xs.forEach((x, i) => {
      position.set([x, heightAt(x, z), z], (j * cols + i) * 3);
    }),
  );
  const h = (i, j) => position[(j * cols + i) * 3 + 1],
    c = (v, top) => Math.min(top, Math.max(0, v));
  zs.forEach((_, j) =>
    xs.forEach((_x, i) => {
      const a = c(i - 1, cols - 1),
        b = c(i + 1, cols - 1),
        d = c(j - 1, zs.length - 1),
        e = c(j + 1, zs.length - 1);
      n.set((h(a, j) - h(b, j)) / (xs[b] - xs[a]), 1, (h(i, d) - h(i, e)) / (zs[e] - zs[d]))
        .normalize()
        .toArray(normal, (j * cols + i) * 3);
    }),
  );
  const index = [];
  for (let j = 0; j < zs.length - 1; j++)
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i;
      index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

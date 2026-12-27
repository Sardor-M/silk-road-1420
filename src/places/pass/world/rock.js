import * as THREE from 'three/webgpu';
import { lightOnce } from '../../../nature/lit.js';
import { SEEPS } from './seeps.js';
import { loadPack } from './unpack.js';

/** The cliffs, made by tools/pass/build_rock.py: cubes of rock with up to three degrees of detail, drawn in blocks of 48 m. */
const REACH = [
  [9, 36],
  [11, 42],
  [11, 56],
]; // how far the fine and the middle detail reach, by quality.detail
/** Seconds in which a block changes to another degree of detail, and how far the eye must jump to change it at once. */
const CHANGE = 0.45,
  JUMP = 12;
/** Metres to a side of the cells that say where rock is drawn. */
const COVER = 2;
const CELLS = [0.25, 0.5, 1],
  BLOCK = 48;

export async function loadRock(ctx) {
  const { info, raw } = await loadPack('models/pass-rock.bin'),
    { pieces, fine } = info,
    flat = pieces.flatMap(([, levels]) => levels);
  // every stream is read once from start to end; its running value begins again with each piece
  const S = Object.fromEntries(['x', 'y', 'z', 'base', 'u', 'v', 'uv', 'rim', 'to'].map((n) => [n, wide(raw(n))]));
  const B = Object.fromEntries(['na', 'nb', 'cave', 'sky', 'flip'].map((n) => [n, narrow(raw(n))]));
  const total = flat.reduce((s, l) => s + l[2] + l[6] * 2, 0);
  const position = new Float32Array(total * 3),
    normal = new Int8Array(total * 4),
    baked = new Uint8Array(total * 4);
  let top = 0;

  /** Unpacks one piece into the shared corners and returns its triangles. */
  function unpack(origin, [cell, , nv, , nf, , nr]) {
    for (const s of [...Object.values(S), ...Object.values(B)]) s.start();
    const first = top,
      k = cell / fine,
      P = position;
    for (let i = first; i < first + nv; i++) {
      P[i * 3] = origin[0] + (S.x.next() - 200) * k;
      P[i * 3 + 1] = origin[1] + (S.y.next() - 200) * k;
      P[i * 3 + 2] = origin[2] + (S.z.next() - 200) * k;
      let a = B.na.next() / 31.5 - 1,
        b = B.nb.next() / 31.5 - 1;
      const y = 1 - Math.abs(a) - Math.abs(b);
      if (y < 0) {
        const c = a;
        a = (1 - Math.abs(b)) * Math.sign(c || 1);
        b = (1 - Math.abs(c)) * Math.sign(b || 1);
      }
      const l = 127 / Math.hypot(a, y, b);
      normal[i * 4] = a * l;
      normal[i * 4 + 1] = y * l;
      normal[i * 4 + 2] = b * l;
      baked[i * 4] = B.cave.next() * 17;
      baked[i * 4 + 1] = B.sky.next() * 8.22;
    }
    /** How flat the two halves of a face lie when it is cut from a to c. */
    const bend = (a, b, c, d) => {
      const ux = P[b * 3] - P[a * 3],
        uy = P[b * 3 + 1] - P[a * 3 + 1],
        uz = P[b * 3 + 2] - P[a * 3 + 2],
        vx = P[c * 3] - P[a * 3],
        vy = P[c * 3 + 1] - P[a * 3 + 1],
        vz = P[c * 3 + 2] - P[a * 3 + 2];
      const wx = P[d * 3] - P[a * 3],
        wy = P[d * 3 + 1] - P[a * 3 + 1],
        wz = P[d * 3 + 2] - P[a * 3 + 2];
      const nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx,
        mx = vy * wz - vz * wy,
        my = vz * wx - vx * wz,
        mz = vx * wy - vy * wx;
      return (nx * mx + ny * my + nz * mz) / (Math.hypot(nx, ny, nz) * Math.hypot(mx, my, mz) + 1e-9);
    };
    const index = new Uint32Array((nf + nr) * 6);
    let w = 0;
    const put = (a, b, c) => {
      index[w++] = a;
      index[w++] = b;
      index[w++] = c;
    };
    for (let i = 0; i < nf; i++) {
      const q = S.base.next(),
        u = first + q - S.u.next(),
        v = first + q - S.v.next(),
        c = first + q - S.uv.next(),
        flip = B.flip.next(),
        a = first + q,
        b = flip ? u : v,
        d = flip ? v : u;
      if (bend(a, b, c, d) >= bend(b, c, d, a)) {
        put(a, b, c);
        put(a, c, d);
      } else {
        put(b, c, d);
        put(b, d, a);
      }
    }
    // the rim runs back into the rock, so that neighbours with different detail never show a gap
    top = first + nv;
    for (let i = 0; i < nr; i++) {
      const r = S.rim.next(),
        a = first + r,
        b = first + r - S.to.next();
      for (const from of [a, b]) {
        for (let j = 0; j < 3; j++) P[top * 3 + j] = P[from * 3 + j] - (normal[from * 4 + j] / 127) * cell * 1.3;
        for (let j = 0; j < 4; j++) {
          normal[top * 4 + j] = normal[from * 4 + j];
          baked[top * 4 + j] = baked[from * 4 + j];
        }
        top++;
      }
      put(b, a, top - 2);
      put(b, top - 2, top - 1);
    }
    return index;
  }

  const blocks = new Map();
  for (const [origin, levels] of pieces) {
    const made = levels.map((l) => ({ cell: l[0], index: unpack(origin, l) })),
      key = `${Math.floor(origin[0] / BLOCK)},${Math.floor(origin[2] / BLOCK)}`;
    if (!blocks.has(key)) blocks.set(key, { levels: [[], [], []] });
    // a piece that has no fine version uses the best it has
    CELLS.forEach((cell, i) => blocks.get(key).levels[i].push((made.find((m) => m.cell >= cell) ?? made.at(-1)).index));
  }

  const covered = new Map(),
    cellAt = (x, z) => `${Math.round(x / COVER)},${Math.round(z / COVER)}`;
  for (let i = 0; i < total; i += 3) {
    const key = cellAt(position[i * 3], position[i * 3 + 2]);
    covered.set(key, Math.max(covered.get(key) ?? -Infinity, position[i * 3 + 1]));
  }

  /** Level places on the cliffs where a plant could hold on, with the way the open air lies. */
  const ledges = [];
  for (let i = 0, step = 37; i < total; i += step) {
    const up = normal[i * 4 + 1] / 127;
    if (up < 0.8 || up > 0.985 || baked[i * 4] < 120 || baked[i * 4 + 1] < 60) continue;
    const nx = normal[i * 4],
      nz = normal[i * 4 + 2],
      l = Math.hypot(nx, nz) || 1;
    ledges.push({ x: position[i * 3], y: position[i * 3 + 1], z: position[i * 3 + 2], nx: nx / l, nz: nz / l });
  }
  /** Steep dark cracks near a seep, low enough to be looked at. */
  const cracks = [];
  for (let i = 0; i < total; i += 3) {
    const up = normal[i * 4 + 1] / 127,
      x = position[i * 3],
      y = position[i * 3 + 1],
      z = position[i * 3 + 2];
    if (Math.abs(up) > 0.5 || baked[i * 4] > 205 || baked[i * 4 + 1] < 50 || y > 13) continue;
    if (!SEEPS.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r)) continue;
    const l = Math.hypot(normal[i * 4], normal[i * 4 + 2]) || 1;
    cracks.push({ x, y, z, nx: normal[i * 4] / l, nz: normal[i * 4 + 2] / l });
  }
  const shared = {
    position: new THREE.BufferAttribute(position, 3),
    normal: new THREE.BufferAttribute(normal, 4, true),
    light: new THREE.BufferAttribute(baked, 4, true),
  };
  /** The height of the rock within a few steps of a spot, or -Infinity where none is drawn; and whether it reaches the height y. */
  const topAt = (x, z) => covered.get(cellAt(x, z)) ?? -Infinity,
    covers = (x, z, y = -1e9) => topAt(x, z) >= y;
  return {
    ledges,
    cracks,
    topAt,
    covers,
    build: (materials, light) => buildRock({ blocks, shared, position, materials, light, reach: REACH[ctx.quality.detail] }),
  };
}

function buildRock({ blocks, shared, position, materials, light, reach: [close, middle] }) {
  const { rock, changingRock } = materials;
  const object = new THREE.Group(),
    rows = [],
    v = new THREE.Vector3();
  object.name = 'cliffs';
  for (const { levels } of blocks.values()) {
    const ranges = levels.map((list) => list.reduce((s, a) => s + a.length, 0)),
      index = new Uint32Array(ranges[0] + ranges[1] + ranges[2]);
    let at = 0;
    for (const a of levels.flat()) {
      index.set(a, at);
      at += a.length;
    }
    const indices = new THREE.BufferAttribute(index, 1),
      [g, ...halves] = [0, 1, 2].map(() => {
        const one = new THREE.BufferGeometry().setIndex(indices);
        for (const [name, a] of Object.entries(shared)) one.setAttribute(name, a);
        return one;
      });
    g.boundingBox = new THREE.Box3();
    for (const a of levels[2]) for (let i = 0; i < a.length; i += 2) g.boundingBox.expandByPoint(v.fromArray(position, a[i] * 3));
    g.boundingBox.expandByScalar(0.8);
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(g, rock);
    mesh.castShadow = mesh.receiveShadow = true;
    object.add(mesh);
    const [old, next] = halves.map((half) => {
      Object.assign(half, { boundingBox: g.boundingBox, boundingSphere: g.boundingSphere });
      const m = lightOnce(new THREE.Mesh(half, changingRock));
      Object.assign(m, { receiveShadow: true, visible: false });
      Object.assign(m.userData, { moves: true, share: 1 });
      object.add(m);
      return m;
    });
    const starts = [0, ranges[0], ranges[0] + ranges[1]],
      row = { mesh, old, next, left: 0, g, box: g.boundingBox, ranges, starts, now: 2 };
    // the shadow maps cannot show the finest detail, so the wide ones draw the roughest rock
    mesh.onBeforeShadow = (_r, _o, _c, shadowCamera) => {
      const l = shadowCamera.right > 40 ? 2 : row.now;
      g.setDrawRange(starts[l], ranges[l]);
    };
    mesh.onAfterShadow = () => g.setDrawRange(starts[row.now], ranges[row.now]);
    // while the two halves are seen, the block itself only casts its shadow
    mesh.onBeforeRender = (_r, _s, camera) => row.left && camera.isPerspectiveCamera && g.setDrawRange(0, 3);
    mesh.onAfterRender = mesh.onAfterShadow;
    rows.push(row);
  }

  // drawn from the start, so that its shader is ready when the first block changes
  rows[0].old.visible = true;
  rows[0].old.geometry.setDrawRange(0, 3);

  const eye = new THREE.Vector3(1e9, 0, 0);
  let sunSeen = -1;
  /** While a block changes, both degrees of detail are drawn, and share the dots of the picture between them. */
  function fade(row, dt) {
    row.left = Math.max(0, row.left - dt / CHANGE);
    row.old.visible = row.next.visible = row.left > 0;
    row.next.userData.share = 1 - row.left;
    row.old.userData.share = -row.left;
  }
  /** Chooses the detail of every block by its distance from the eye. */
  function update(camera, dt) {
    for (const row of rows) if (row.left) fade(row, dt);
    if (sunSeen !== light.version) {
      sunSeen = light.version;
      for (const row of rows) row.mesh.castShadow = light.anySun(row.box);
    }
    const moved = camera.position.distanceTo(eye);
    if (moved < 2) return;
    eye.copy(camera.position);
    for (const row of rows) {
      const d = row.box.distanceToPoint(eye),
        want = d < close ? 0 : d < middle ? 1 : 2;
      if (want === row.now) continue;
      if (moved < JUMP) {
        row.old.geometry.setDrawRange(row.starts[row.now], row.ranges[row.now]);
        row.next.geometry.setDrawRange(row.starts[want], row.ranges[want]);
        row.left = 1;
        fade(row, 0);
      }
      row.now = want;
      row.g.setDrawRange(row.starts[want], row.ranges[want]);
    }
  }
  return { object, update };
}

/** 16-bit numbers kept as zigzag differences. */
function wide(a) {
  const n = a.length / 2;
  let i = 0,
    v = 0;
  return {
    start() {
      v = 0;
    },
    next() {
      const z = a[i] | (a[n + i] << 8);
      i++;
      v += (z >>> 1) ^ -(z & 1);
      return v;
    },
  };
}
/** Bytes kept as differences that wrap round. */
function narrow(a) {
  let i = 0,
    v = 0;
  return {
    start() {
      v = 0;
    },
    next() {
      v = (v + a[i++]) & 255;
      return v;
    },
  };
}

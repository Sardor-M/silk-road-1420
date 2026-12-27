import * as THREE from 'three/webgpu';

const TILE = 80; // cells of 0.5 m to the side of one piece of ground

const STEEP = 1.3; // metres up in one cell: there the ground is a wall, and the rock itself is drawn

/** The ground you ride on: 40 m pieces, full detail near the eye and every second corner further off. */
export function createGround(maps, material) {
  const { near, ground, layer } = maps,
    { nx, nz, step, x0, z0 } = near,
    object = new THREE.Group(),
    pieces = [];
  object.name = 'ground';
  for (let j0 = 0; j0 + TILE < nz + TILE - 1; j0 += TILE)
    for (let i0 = 0; i0 + TILE < nx + TILE - 1; i0 += TILE) {
      // deep among the rocks nobody sees the ground
      let open = false;
      for (let j = j0; j <= j0 + TILE && !open; j += 2)
        for (let i = i0; i <= i0 + TILE; i += 2)
          if (i < nx && j < nz && layer.edge[j * nx + i] > 58) {
            open = true;
            break;
          }
      if (!open) continue;
      const w = TILE + 1,
        position = new Float32Array(w * w * 3),
        normal = new Int8Array(w * w * 4),
        hollow = new Float32Array(w * w),
        h = (i, j) => ground[Math.min(nz - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))];
      for (let b = 0; b < w; b++)
        for (let a = 0; a < w; a++) {
          const k = b * w + a,
            i = i0 + a,
            j = j0 + b;
          position[k * 3] = x0 + i * step;
          position[k * 3 + 1] = h(i, j);
          position[k * 3 + 2] = z0 + j * step;
          const sx = (h(i - 1, j) - h(i + 1, j)) / (2 * step),
            sz = (h(i, j - 1) - h(i, j + 1)) / (2 * step),
            l = 127 / Math.hypot(sx, 1, sz);
          normal[k * 4] = sx * l;
          normal[k * 4 + 1] = l;
          normal[k * 4 + 2] = sz * l;
          hollow[k] = maps.hollowAt(x0 + i * step, z0 + j * step);
        }
      const make = (s) => {
        const index = [],
          keep = (a, b) => {
            let open = false,
              low = 1e9,
              high = -1e9;
            for (const [p, q] of [
              [0, 0],
              [s, 0],
              [0, s],
              [s, s],
            ]) {
              const i = i0 + a + p,
                j = j0 + b + q;
              if (i >= nx || j >= nz) return false;
              const y = ground[j * nx + i];
              low = Math.min(low, y);
              high = Math.max(high, y);
              open ||= layer.edge[j * nx + i] > 58;
            }
            return open && (high - low < STEEP * s || layer.edge[(j0 + b) * nx + i0 + a] > 126 || layer.soil[(j0 + b) * nx + i0 + a] > 90);
          };
        for (let b = 0; b < TILE; b += s)
          for (let a = 0; a < TILE; a += s) {
            if (!keep(a, b)) continue;
            const k = b * w + a,
              r = k + s,
              d = k + s * w,
              e = d + s;
            index.push(k, d, r, r, d, e);
          }
        return index;
      };
      const fine = make(1),
        rough = make(2),
        g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(position, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
      g.setAttribute('hollow', new THREE.BufferAttribute(hollow, 1));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array([...fine, ...rough]), 1));
      g.setDrawRange(0, fine.length);
      const mesh = new THREE.Mesh(g, material);
      mesh.receiveShadow = true;
      object.add(mesh);
      g.computeBoundingSphere();
      pieces.push({ g, center: g.boundingSphere.center, fine: fine.length, rough: rough.length });
    }
  return {
    object,
    update(camera) {
      for (const p of pieces) {
        const far = p.center.distanceTo(camera.position) > 70;
        p.g.setDrawRange(far ? p.fine : 0, far ? p.rough : p.fine);
      }
    },
  };
}

/** Slopes and plateaus beyond the cliffs, on a 3 m grid, left out where the cliffs or the near ground are drawn. */
export function createHills(maps, material, isRock) {
  const { wide, near, hill, layer } = maps,
    { nx, nz, x0, z0 } = wide,
    S = 2,
    step = wide.step * S,
    w = Math.floor((nx - 1) / S) + 1,
    d = Math.floor((nz - 1) / S) + 1;
  const position = new Float32Array(w * d * 3),
    h = (i, j) => hill[Math.min(nz - 1, Math.max(0, j * S)) * nx + Math.min(nx - 1, Math.max(0, i * S))];
  for (let j = 0; j < d; j++)
    for (let i = 0; i < w; i++) {
      position.set([x0 + i * step, h(i, j) - 0.12, z0 + j * step], (j * w + i) * 3);
    }
  const open = (x, z) => {
    const i = Math.round((x - near.x0) / near.step),
      j = Math.round((z - near.z0) / near.step);
    return i >= 0 && j >= 0 && i < near.nx && j < near.nz && layer.edge[j * near.nx + i] > 72;
  };
  // on a cliff face any rock will do; behind the rim it must fill the whole cell, or a dark hole stays open to the sky
  const filled = (x, z, y) =>
    maps.edge(x, z) > -12
      ? isRock(x, z)
      : [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => isRock(x + (a * step) / 2, z + (b * step) / 2, y)));
  const inside = (x, z) => x > near.x0 && z > near.z0 && x < near.x0 + (near.nx - 1) * near.step && z < near.z0 + (near.nz - 1) * near.step;
  const object = new THREE.Group(),
    T = 120;
  object.name = 'hills';
  const all = new THREE.BufferGeometry();
  all.setAttribute('position', new THREE.BufferAttribute(position, 3));
  const every = [];
  for (let j = 0; j < d - 1; j++)
    for (let i = 0; i < w - 1; i++) {
      const k = j * w + i;
      every.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
    }
  all.setIndex(every);
  all.computeVertexNormals();
  const { normal } = all.attributes;
  for (let j0 = 0; j0 < d - 1; j0 += T)
    for (let i0 = 0; i0 < w - 1; i0 += T) {
      const index = [];
      for (let j = j0; j < Math.min(d - 1, j0 + T); j++)
        for (let i = i0; i < Math.min(w - 1, i0 + T); i++) {
          const k = j * w + i,
            x = x0 + (i + 0.5) * step,
            z = z0 + (j + 0.5) * step;
          const rocky = [0, S].flatMap((b) =>
            [0, S].map((a) => layer.rocky[Math.min(nz - 1, j * S + b) * nx + Math.min(nx - 1, i * S + a)]),
          );
          // the grid cannot show an upright cliff: where it would hang like a curtain the rock itself is drawn
          const tall = [k, k + 1, k + w, k + w + 1].map((q) => position[q * 3 + 1]),
            drop = Math.max(...tall) - Math.min(...tall);
          if (
            (filled(x, z, Math.max(...tall) - drop / 2) &&
              (Math.min(...rocky) > 150 || (drop > 5 && maps.soil(x, z) < 0.35 && inside(x, z)))) ||
            (open(x - step / 2, z - step / 2) &&
              open(x + step / 2, z - step / 2) &&
              open(x - step / 2, z + step / 2) &&
              open(x + step / 2, z + step / 2))
          )
            continue;
          index.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
        }
      if (!index.length) continue;
      const g = new THREE.BufferGeometry(),
        map = new Map(),
        P = [],
        N = [],
        H = [],
        I = index.map((k) => {
          let q = map.get(k);
          if (q === undefined) {
            map.set(k, (q = map.size));
            P.push(position[k * 3], position[k * 3 + 1], position[k * 3 + 2]);
            N.push(normal.getX(k), normal.getY(k), normal.getZ(k));
            H.push(maps.hollowAt(position[k * 3], position[k * 3 + 2]));
          }
          return q;
        });
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('hollow', new THREE.Float32BufferAttribute(H, 1));
      g.setIndex(I);
      const mesh = new THREE.Mesh(g, material);
      mesh.receiveShadow = true;
      object.add(mesh);
    }
  return object;
}

/** A plain core inside the cliffs, some metres behind their faces: where a crack goes right through, it shows rock and not the sky. */
export function createCore(maps, material) {
  const { wide, near, relief, hill } = maps,
    { nx, nz, step, x0, z0 } = wide,
    IN = 3,
    S = 2;
  const from = (v, o) => Math.max(IN, Math.ceil((v - o) / step)),
    i0 = from(near.x0, x0),
    j0 = from(near.z0, z0);
  const w = Math.floor((Math.min(nx - IN - 1, (near.x0 + near.nx * near.step - x0) / step) - i0) / S),
    d = Math.floor((Math.min(nz - IN - 1, (near.z0 + near.nz * near.step - z0) / step) - j0) / S);
  const position = new Float32Array(w * d * 3),
    light = new Uint8Array(w * d * 4),
    index = [];
  for (let j = 0; j < d; j++)
    for (let i = 0; i < w; i++) {
      const a = i0 + i * S,
        b = j0 + j * S,
        k = j * w + i;
      let low = 1e9,
        high = -1e9;
      for (let q = -IN; q <= IN; q++)
        for (let p = -IN; p <= IN; p++) {
          const y = relief[(b + q) * nx + a + p];
          low = Math.min(low, y);
          high = Math.max(high, y);
        }
      const steep = high - low > 7;
      // under a gentle slope it stays out of sight
      if (maps.soil(x0 + a * step, z0 + b * step) > 0.3) low = Math.min(low, hill[b * nx + a] - 3);
      position.set([x0 + a * step, low - 1.2, z0 + b * step], k * 3);
      // dark in the cracks of a wall, but plain rock behind the crest
      const x = x0 + a * step,
        z = z0 + b * step,
        shown = !steep && (maps.soil(x, z) > 0.15 || maps.edge(x, z) < -9) ? 225 : 100;
      light.set([shown, shown, 0, 0], k * 4);
    }
  for (let j = 0; j < d - 1; j++)
    for (let i = 0; i < w - 1; i++) {
      const k = j * w + i,
        x = position[k * 3] + step,
        z = position[k * 3 + 2] + step;
      if (maps.edge(x, z) < -1.5) index.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('light', new THREE.BufferAttribute(light, 4, true));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'core';
  mesh.receiveShadow = true;
  return mesh;
}

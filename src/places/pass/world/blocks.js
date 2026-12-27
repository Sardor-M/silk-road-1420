import * as THREE from 'three/webgpu';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { random, fbm, clamp01, smoothstep } from '../../../world/landscape/noise.js';
import { Pile } from './pile.js';

/** Broken blocks as hulls: a slab with its corners knocked off. A few hold two or three beds that have not come apart. */
function makeShapes(r) {
  const shapes = [];
  for (let s = 0; s < 14; s++) {
    const beds = s < 9 ? 1 : 2 + (s % 2),
      parts = [];
    let y = -1;
    for (let b = 0; b < beds; b++) {
      const high = 2 / beds,
        sx = r.range(0.74, 1) * (s % 3 ? 1 : 0.75),
        sz = r.range(0.66, 1),
        ox = r.range(-0.12, 0.12) * (beds - 1),
        oz = r.range(-0.12, 0.12) * (beds - 1),
        points = [];
      const skew = r.range(-0.22, 0.22),
        skew2 = r.range(-0.22, 0.22);
      for (const ix of [-1, 1])
        for (const iy of [0, 1])
          for (const iz of [-1, 1]) {
            const c = new THREE.Vector3(
                ix * sx * r.range(0.84, 1.06) + ox + skew * (iy - 0.5),
                y + iy * high * (beds > 1 ? 1 : r.range(0.86, 1)),
                iz * sz * r.range(0.84, 1.06) + oz + skew2 * (iy - 0.5),
              ),
              knocked = r() < 0.3 ? r.range(0.25, 0.55) : r.range(0.04, 0.13);
            for (const axis of ['x', 'y', 'z']) {
              const q = c.clone(),
                inward = axis === 'y' ? (iy ? -1 : 1) * high * 0.5 : axis === 'x' ? -ix : -iz;
              q[axis] += inward * knocked * r.range(0.6, 1.2);
              points.push(q);
            }
          }
      const hull = new ConvexGeometry(points);
      parts.push([hull.attributes.position.array, hull.attributes.normal.array]);
      y += high;
    }
    shapes.push(parts);
  }
  return shapes;
}
/** Crumbs, with few sides. */
function makeChips(r) {
  return Array.from({ length: 10 }, () => {
    const hull = new ConvexGeometry(
      Array.from(
        { length: 8 },
        (_, i) =>
          new THREE.Vector3((i & 1 ? 1 : -1) * r.range(0.55, 1), (i & 2 ? 1 : -1) * r.range(0.55, 1), (i & 4 ? 1 : -1) * r.range(0.5, 1)),
      ),
    );
    return [[hull.attributes.position.array, hull.attributes.normal.array]];
  });
}
const round = (detail) => {
  const g = new THREE.IcosahedronGeometry(1, detail);
  return [[[g.attributes.position.array, g.attributes.position.array]]];
};

/** Stones a person can lift: rounded lumps with a few flat faces. */
function makeWorn(r) {
  return Array.from({ length: 6 }, () => {
    const cuts = Array.from({ length: 6 }, () => ({
      d: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
      at: r.range(0.55, 0.85),
    }));
    const g = new THREE.IcosahedronGeometry(1, 1),
      P = g.attributes.position,
      v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      for (const { d, at } of cuts) {
        const out = v.dot(d) - at;
        if (out > 0) v.addScaledVector(d, -out * 0.85);
      }
      P.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return [[P.array, g.attributes.normal.array]];
  });
}

const KEEP = 48; // metres to the side of one drawn piece

/** Fallen blocks under the cliffs, scree, and rounded stones in the brook. Places come from the maps, so nothing stands in the road. */
export function createBlocks(ctx, maps, material, { placed = [], keepOut = [] }) {
  const r = random(1425),
    shapes = makeShapes(random(7)),
    chips = makeChips(random(8)),
    cobble = round(1),
    worn = makeWorn(random(4)),
    cells = new Map(),
    colliders = [];
  const { heightAt, edge, road, brookAt } = maps,
    dense = [0.45, 0.75, 1][ctx.quality.detail];
  const q = new THREE.Quaternion(),
    tilt = new THREE.Quaternion(),
    e = new THREE.Euler(),
    up = new THREE.Vector3(0, 1, 0),
    n = new THREE.Vector3(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    rest = new THREE.Vector3();

  function put(shape, x, y, z, size, squash, turnBy, casts) {
    const key = `${Math.floor(x / KEEP)},${Math.floor(z / KEEP)},${casts ? 1 : 0}`;
    if (!cells.has(key))
      cells.set(key, { position: new Pile(), normal: new Pile(), rest: new Pile(), spin: new Pile(), high: new Pile(), casts });
    const c = cells.get(key),
      ground = heightAt(x, z),
      shift = r() * 90,
      spin = [turnBy.x, turnBy.y, turnBy.z, turnBy.w];
    for (const [P, N] of shape)
      for (let i = 0; i < P.length; i += 3) {
        rest.set(P[i] * size, P[i + 1] * size * squash, P[i + 2] * size);
        a.copy(rest).applyQuaternion(turnBy);
        b.set(N[i], N[i + 1] / squash, N[i + 2])
          .normalize()
          .applyQuaternion(turnBy);
        c.position.push(x + a.x, y + a.y, z + a.z);
        c.normal.push(b.x, b.y, b.z);
        c.rest.push(rest.x + shift, rest.y + shift * 1.7, rest.z);
        c.spin.push(...spin);
        c.high.push(y + a.y - ground);
      }
  }
  /** Lies as it fell: on the slope, half turned over. */
  function drop(
    x,
    z,
    size,
    { squash = r.range(0.42, 0.85), sink = 0.3, wild = 0.5, shape = r.pick(size > 0.19 ? shapes : r() < 0.55 ? worn : chips) } = {},
  ) {
    const h = 0.4;
    if (keepOut.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + size)) return;
    if (edge(x, z) < (maps.soil(x, z) < 0.4 ? -1.2 : -6.4)) return; // inside the cliff, or where no ground is drawn
    n.set(heightAt(x - h, z) - heightAt(x + h, z), 2 * h, heightAt(x, z - h) - heightAt(x, z + h)).normalize();
    if (n.y < 0.7) return; // nothing rests on a wall
    tilt.setFromUnitVectors(up, n);
    q.setFromEuler(e.set(r.range(-wild, wild), r() * 6.3, r.range(-wild, wild))).premultiply(tilt);
    put(shape, x, heightAt(x, z) + size * squash * (1 - 2 * sink), z, size, squash, q, size > 0.19);
  }

  const { minX, maxX, minZ, maxZ } = ctx.layout.playable,
    any = () => [r.range(minX - 6, maxX + 6), r.range(minZ, maxZ + 14)];
  /** Tries places until enough are found that suit. */
  function scatter(count, suits, make) {
    for (let i = 0, tries = 0; i < count * dense && tries < count * 60; tries++) {
      const [x, z] = any();
      if (r() < suits(x, z)) {
        make(x, z);
        i++;
      }
    }
  }

  // the big ones came down from the walls; the largest are solid and stand clear of the road
  const large = [];
  scatter(
    150 / dense,
    (x, z) => {
      const d = edge(x, z),
        away = road(x, z);
      return away > 5.2 && d > -1.5 && d < 4.5 && brookAt(x, z) > 0.6
        ? smoothstep(4.5, 0, d) * clamp01(0.55 + 1.5 * fbm(x / 21, z / 21, 2, 5))
        : 0;
    },
    (x, z) => {
      const size = Math.min(0.42 + 0.34 * -Math.log(1 - r()), 1.9, road(x, z) - 4.1);
      if (keepOut.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + size)) return;
      if (size < 0.3 || large.some((o) => Math.hypot(o.x - x, o.z - z) < o.size + size)) return;
      large.push({ x, z, size });
      drop(x, z, size, { sink: 0.17, wild: size > 1 ? 0.28 : 0.5 });
      if (edge(x, z) > -0.6) colliders.push({ type: 'circle', x, z, r: size * 0.86 });
      for (let k = 0, m = 5 + size * 9; k < m; k++) {
        // chips lie round every block
        const t = r() * 6.3,
          d = size * r.range(0.95, 2.3);
        drop(x + Math.cos(t) * d, z + Math.sin(t) * d, r.range(0.05, 0.2) * (0.6 + size * 0.4));
      }
    },
  );
  // scree: thick at the foot of the walls, thin on the slopes
  scatter(
    5200,
    (x, z) => {
      const d = edge(x, z);
      return d < -6 || road(x, z) > 34
        ? 0
        : (smoothstep(5.5, -1, d) * clamp01(0.5 + 1.6 * fbm(x / 11, z / 11, 3, 9)) + 0.05) *
            (0.12 + 0.88 * smoothstep(1.6, 3.6, road(x, z)));
    },
    (x, z) => drop(x, z, 0.045 + 0.085 * r() ** 2 + (r() < 0.06 ? r.range(0.08, 0.24) : 0), { sink: 0.22 }),
  );
  // cobbles in and beside the brook
  scatter(
    2600,
    (x, z) => {
      const d = brookAt(x, z);
      return road(x, z) > 40 ? 0 : smoothstep(1.5, 0.2, d) * (0.25 + 0.75 * smoothstep(1.2, 3.2, road(x, z)));
    },
    (x, z) =>
      drop(x, z, Math.min(0.055 + 0.055 * -Math.log(1 - r()), 0.34) * (road(x, z) < 2.6 ? 0.55 : 1), {
        shape: cobble[0],
        squash: r.range(0.5, 0.8),
        sink: 0.26,
        wild: 0.2,
      }),
  );

  // set by hand: the cairn and the edge of the spring
  for (const s of placed)
    put(
      s.round ? worn[s.shape % 6] : shapes[s.shape % 9],
      s.x,
      s.y,
      s.z,
      s.size,
      s.squash,
      q.setFromEuler(e.set(s.tilt ?? 0, s.turn, s.roll ?? 0)).clone(),
      true,
    );

  const object = new THREE.Group(),
    parts = [];
  object.name = 'blocks';
  for (const c of cells.values()) {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [
      ['position', 3],
      ['normal', 3],
      ['rest', 3],
      ['spin', 4],
      ['high', 1],
    ])
      g.setAttribute(name, new THREE.BufferAttribute(c[name].done(), size));
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = c.casts;
    mesh.receiveShadow = true;
    object.add(mesh);
    g.computeBoundingSphere();
    parts.push({ mesh, reach: (c.casts ? 150 : [38, 50, 62][ctx.quality.detail]) + g.boundingSphere.radius });
  }
  cells.clear(); // the functions made here outlive the building, and would keep it all
  /** Crumbs further off than this are smaller than a dot. */
  const update = (camera) => {
    for (const p of parts) p.mesh.visible = p.mesh.geometry.boundingSphere.center.distanceTo(camera.position) < p.reach;
  };
  return { object, colliders, large, update };
}

import * as THREE from 'three/webgpu';
import { random } from '../../world/landscape/noise.js';
import { PLANT } from '../tiles.js';
import { PlantShape } from './shape.js';
import { Copies, PLANT_CORNERS } from './copies.js';
import { share } from './detail.js';

/** The share of leaves at which a vine joins the distant ones. */
const FAR = 0.16;
const UP = new THREE.Vector3(0, 1, 0);
const quarter = (i) => [(i % 2) * 0.5 + 0.005, i < 2 ? 0.505 : 0.005, 0.49, 0.49];

/**
 * A grape vine over a trellis, grown round the middle of its roof. A plan is in world coordinates:
 *   roof     corners [x, z] of a four-sided area that the poles cover
 *   height   (x, z) => height of the poles
 *   stems    [x, z, y] where each trunk leaves the ground, beside a post
 *   leaves   leaves per square metre; 230 gives deep shade with flecks of sun
 *   grapes   bunches per square metre
 */
function growVine({ roof, height, stems, leaves = 230, grapes = 0.7, hang = 0.5, seed = 5 }) {
  const r = random(seed);
  const shape = new PlantShape();
  const mx = roof.reduce((sum, p) => sum + p[0], 0) / 4;
  const mz = roof.reduce((sum, p) => sum + p[1], 0) / 4;
  // grown round its own middle, because the material fades plants by the distance to the point where they stand
  const [a, b, c, d] = roof.map(([x, z]) => new THREE.Vector2(x - mx, z - mz)),
    level = (x, z) => height(x + mx, z + mz);
  /** u and v run 0..1 over the roof. */
  const over = (u, v, lift = 0) => {
    const x = (a.x * (1 - u) + b.x * u) * (1 - v) + (d.x * (1 - u) + c.x * u) * v;
    const z = (a.y * (1 - u) + b.y * u) * (1 - v) + (d.y * (1 - u) + c.y * u) * v;
    return new THREE.Vector3(x, level(x, z) + lift, z);
  };
  const wide = a.distanceTo(b),
    long = b.distanceTo(c),
    area = wide * long,
    runners = [];

  const wood = (points, r0, r1, sides, rank) => {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'),
      n = Math.max(6, Math.round(curve.getLength() * 5)),
      out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        p = curve.getPoint(t);
      p.x += Math.sin(t * 23 + r0 * 900) * r0 * 0.7;
      p.z += Math.cos(t * 19) * r0 * 0.7;
      out.push({ p, r: (r0 + (r1 - r0) * t) * (1 + 0.16 * Math.sin(t * n * 1.9)) });
    }
    shape.tube(out, sides, { tile: PLANT.juniperBark, rank, scale: 0.3 });
    return out.map((q) => q.p);
  };

  for (const [stemX, stemZ, y] of stems) {
    const x = stemX - mx,
      z = stemZ - mz;
    // the trunk climbs its post, then forks into canes that cross the roof
    let best = [0, 0],
      near = 1e9;
    for (let i = 0; i <= 20; i++)
      for (let k = 0; k <= 20; k++) {
        const p = over(i / 20, k / 20),
          q = Math.hypot(p.x - x, p.z - z);
        if (q < near) {
          near = q;
          best = [i / 20, k / 20];
        }
      }
    const top = over(...best, 0.05),
      foot = new THREE.Vector3(x, y - 0.05, z),
      w = () => r.range(-0.07, 0.07);
    wood(
      [
        foot,
        foot
          .clone()
          .lerp(top, 0.3)
          .add(new THREE.Vector3(w(), 0, w())),
        foot
          .clone()
          .lerp(top, 0.7)
          .add(new THREE.Vector3(w(), 0, w())),
        top,
      ],
      0.042,
      0.026,
      8,
      0,
    );
    for (let i = 0; i < 5; i++) {
      const goal = [r.range(0.04, 0.96), r.range(0.04, 0.96)],
        line = [top];
      for (let k = 1; k <= 4; k++)
        line.push(
          over(
            best[0] + ((goal[0] - best[0]) * k) / 4 + w() * 0.6,
            best[1] + ((goal[1] - best[1]) * k) / 4 + w() * 0.6,
            r.range(0.03, 0.12),
          ),
        );
      runners.push(...wood(line, 0.02, 0.007, 5, 0));
    }
  }
  // green shoots leave the canes and hang over the edges
  const shoots = [];
  for (let i = 0; i < area * 1.6; i++) {
    const p = r.pick(runners).clone();
    const turn = r() * 6.283;
    const reach = r.range(0.5, 1.5);
    const side = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn));
    const q = p
      .clone()
      .addScaledVector(side, reach * 0.55)
      .add(new THREE.Vector3(0, r.range(0, 0.16), 0));
    const end = p
      .clone()
      .addScaledVector(side, reach)
      .add(new THREE.Vector3(0, r() < 0.3 ? -r.range(0.1, hang) : r.range(-0.05, 0.12), 0));
    shoots.push(wood([p, q, end], 0.0045, 0.002, 3, 0.55));
  }

  const count = Math.round(area * leaves),
    along = new THREE.Vector3(),
    face = new THREE.Vector3(),
    right = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    let p;
    if (r() < 0.45) p = r.pick(r.pick(shoots)).clone();
    else p = over(r.range(-0.03, 1.03), r.range(-0.03, 1.03));
    p.x += r.range(-0.12, 0.12);
    p.z += r.range(-0.12, 0.12);
    p.y += r.range(-0.06, 0.15);
    const turn = r() * 6.283,
      k = r.range(0.105, 0.165),
      under = p.y < level(p.x, p.z) + 0.03;
    // leaves lie like roof tiles with the tip hanging
    along.set(Math.cos(turn), r.range(-1.1, 0.15), Math.sin(turn)).normalize();
    face.copy(UP).addScaledVector(new THREE.Vector3(r() - 0.5, 0, r() - 0.5), 1.1);
    right.crossVectors(along, face).normalize();
    shape.card(p, along, right, {
      wide: k,
      high: k,
      tile: PLANT.vine,
      window: quarter(Math.floor(r() * 4)),
      rank: i / count,
      steps: 1,
      shade: under ? r.range(0.35, 0.65) : r.range(0.75, 1),
      cup: i < count * 0.4 ? 0 : 0.14,
      loose: 0.8,
      phase: r() * 6.283,
      normal: (q, f) =>
        f
          .clone()
          .multiplyScalar(f.y < 0 ? -0.6 : 0.6)
          .add(UP)
          .normalize(),
    });
  }
  for (let i = 0; i < area * grapes; i++) {
    const p = over(r.range(0.08, 0.92), r.range(0.08, 0.92), -0.06),
      skin = r() < 0.55 ? 0 : 1,
      size = r.range(0.8, 1.2);
    shape.tube(
      [
        { p: p.clone().setY(p.y + 0.1), r: 0.002 },
        { p: p.clone().setY(p.y - 0.12 * size), r: 0.0015 },
      ],
      3,
      { tile: PLANT.vine, rank: 0.4 },
    );
    for (let k = 0; k < 42; k++) {
      const t = k / 42,
        w = 0.042 * size * Math.sqrt(1 - t) * (0.6 + 0.4 * Math.min(1, t * 6)),
        turn = k * 2.4;
      shape.berry(
        new THREE.Vector3(p.x + Math.cos(turn) * w, p.y - t * 0.17 * size, p.z + Math.sin(turn) * w),
        0.0088 * r.range(0.85, 1.12),
        { tile: PLANT.fruit, quarter: skin, rank: 0.55 + 0.4 * t, shade: 0.55, anchor: p, phase: i },
      );
    }
  }

  return { shape: shape.finish(), x: mx, z: mz, height: over(0.5, 0.5).y, size: Math.max(wide, long) };
}

/** All vines of a place: those close by one by one, the others thinned and together in one mesh. */
export function createVines(plans, { material, reach }) {
  const group = new THREE.Group(),
    view = new THREE.Frustum(),
    matrix = new THREE.Matrix4(),
    ball = new THREE.Sphere();
  group.name = 'vines';
  const vines = plans.map((plan) => {
    const vine = growVine(plan),
      copies = new Copies(vine.shape, material, 1),
      { upTo } = vine.shape.userData;
    copies.add(vine.x, 0, vine.z, 0, 1, vine.height, 0.1, 1);
    group.add(copies.object);
    return { ...vine, copies, upTo, near: true };
  });
  const together = joinFar(vines),
    far = new THREE.Mesh(together.geometry, material);
  far.frustumCulled = false;
  far.castShadow = far.receiveShadow = true;
  group.add(far);

  return {
    object: group,
    update(camera) {
      const { x, y, z } = camera.position;
      let changed = false;
      view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
      for (const vine of vines) {
        const away = Math.hypot(x - vine.x, y - vine.height / 2, z - vine.z),
          part = share(vine.height, away, reach);
        const near = part > FAR * (vine.near ? 1 : 1.1);
        changed ||= near !== vine.near;
        vine.near = near;
        ball.center.set(vine.x, vine.height, vine.z);
        ball.radius = vine.size;
        const { object } = vine.copies;
        if (near) vine.copies.show(vine.upTo(part), () => vine.upTo(part * 0.5), view.intersectsSphere(ball) ? 1 : 0);
        object.visible = near;
      }
      if (changed) together.pick(vines);
      far.visible = together.geometry.drawRange.count > 0;
    },
  };
}

/** One geometry with the first leaves of every vine. Its corners carry `place` and `look` themselves, which copies have once each. */
function joinFar(vines) {
  const data = { position: [], normal: [], uv: [], anchor: [], traits: [], place: [], look: [] },
    parts = [];
  for (const { shape, x, z, height, upTo } of vines) {
    const first = data.position.length / 3,
      moved = new Map(),
      index = [];
    for (let i = 0; i < upTo(FAR); i++) {
      const from = shape.index.array[i];
      if (!moved.has(from)) {
        moved.set(from, first + moved.size);
        for (const name of PLANT_CORNERS) {
          const { array, itemSize } = shape.attributes[name];
          for (let k = 0; k < itemSize; k++) data[name].push(array[from * itemSize + k]);
        }
        data.place.push(x, 0, z, 0);
        data.look.push(1, height, 0.1, 1);
      }
      index.push(moved.get(from));
    }
    parts.push(index);
  }
  const geometry = new THREE.BufferGeometry(),
    corners = data.position.length / 3;
  for (const [name, list] of Object.entries(data)) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, corners ? list.length / corners : 3));
  }
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(parts.reduce((sum, part) => sum + part.length, 0)), 1));
  geometry.setDrawRange(0, 0);
  return {
    geometry,
    pick(all) {
      let count = 0;
      all.forEach(({ near }, i) => {
        if (near) return;
        geometry.index.array.set(parts[i], count);
        count += parts[i].length;
      });
      geometry.index.needsUpdate = true;
      geometry.setDrawRange(0, count);
    },
  };
}

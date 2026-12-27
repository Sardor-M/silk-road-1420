import * as THREE from 'three/webgpu';
import { attribute, float, max, min, mix, mx_noise_float, positionLocal, smoothstep, vec2, vec3 } from 'three/tsl';
import { random } from '../../../../world/landscape/noise.js';
import { roadPoint } from '../plan.js';
import { Shapes } from '../shapes.js';

/** Middles of the horny plates on the back, in metres: five along the spine and four on each side. */
const PLATES = [
  [0, 0.078],
  [0, 0.04],
  [0, 0],
  [0, -0.04],
  [0, -0.076],
  ...[0.06, 0.021, -0.021, -0.06].flatMap((z) => [
    [0.047, z],
    [-0.047, z],
  ]),
];
const LONG = 0.108,
  WIDE = 0.086,
  HIGH = 0.078;
const SKIN = [0.3, 0.235, 0.13];

/** The shell, 21 cm long, standing over y = 0. */
function shellGeometry() {
  const g = new THREE.SphereGeometry(1, 56, 30, 0, Math.PI * 2, 0, Math.PI * 0.62),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * WIDE,
      z = p.getZ(i) * LONG,
      y = p.getY(i);
    const lumps = Math.max(...PLATES.map(([px, pz]) => 1 - Math.hypot(x - px, z - pz) / 0.026), 0);
    const rim = Math.max(0, 0.22 - y) * 0.055;
    p.setXYZ(i, x * (1 + rim * 2), 0.032 + (y > 0 ? y ** 0.88 : y * 0.35) * HIGH + 0.0065 * lumps * Math.max(0, y), z * (1 + rim * 2));
  }
  g.computeVertexNormals();
  return g;
}

/** Horn in rings, dark in the middle of every plate, with furrows between the plates. */
function shellMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }),
    p = positionLocal;
  let first = float(9),
    second = float(9);
  for (const [x, z] of PLATES) {
    const d = p.xz.sub(vec2(x, z)).mul(vec2(1, 1.12)).length();
    second = min(second, max(first, d));
    first = min(first, d);
  }
  const edge = second.sub(first).toVar(),
    furrow = smoothstep(0.0025, 0.0004, edge),
    rings = edge
      .mul(900)
      .add(mx_noise_float(p.mul(130)).mul(1.4))
      .sin()
      .mul(0.5)
      .add(0.5);
  const dark = smoothstep(0.019, 0.006, first.add(mx_noise_float(p.mul(75)).mul(0.007)));
  const horn = mix(vec3(0.42, 0.29, 0.12), vec3(0.075, 0.05, 0.028), dark).mul(rings.mul(0.3).add(0.75));
  const under = smoothstep(0.034, 0.024, p.y);
  m.colorNode = mix(mix(horn, vec3(0.2, 0.15, 0.095), furrow), vec3(0.4, 0.31, 0.17), under.mul(0.8));
  m.roughnessNode = mix(float(0.52), 0.9, furrow.max(rings.mul(0.3)));
  return m;
}

/** Head and legs, each around its own joint. */
function limb(points, claws) {
  const b = new Shapes();
  b.tint = SKIN;
  b.tube(points, 9);
  const [x, y, z, r] = points.at(-1);
  if (claws) {
    b.tint = [0.09, 0.07, 0.05];
    for (const s of [-1, -0.33, 0.33, 1])
      b.tube(
        [
          [x + s * r * 0.8, y, z + r * 0.4, 0.0026],
          [x + s * r, y - 0.004, z + r * 1.6, 0.0008],
        ],
        4,
      );
  } else {
    b.blob(x, y + 0.001, z + 0.006, r * 1.18, r * 0.98, r * 1.5, { fine: true });
    b.tint = [0.012, 0.01, 0.008];
    for (const s of [-1, 1]) b.blob(s * r * 0.92, y + r * 0.34, z + 0.012, 0.0026, 0.0026, 0.0026);
  }
  return b.geometry();
}

function makeTortoise(materials) {
  const body = new THREE.Group(),
    add = (geometry, material, x, y, z) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      body.add(mesh);
      return mesh;
    };
  add(shellGeometry(), materials.shell, 0, 0, 0);
  const head = add(
    limb([
      [0, 0, -0.01, 0.014],
      [0, 0.006, 0.02, 0.0125],
      [0, 0.016, 0.042, 0.0125],
    ]),
    materials.skin,
    0,
    0.035,
    0.088,
  );
  const legs = [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ].map(([side, end]) => {
    const points = [
      [0, 0.006, 0, 0.0165],
      [side * 0.013, -0.012, end * 0.006, 0.016],
      [side * 0.017, -0.033, end * 0.007, 0.0135],
    ];
    return add(limb(points, true), materials.skin, side * 0.058, 0.036, end * 0.066);
  });
  return { body, head, legs };
}

/** Steppe tortoises that plod between the tufts, stop, and draw in their heads when somebody bends down to them. */
export function createTortoises(ctx, heightAt, front) {
  const skin = new THREE.MeshStandardNodeMaterial({ roughness: 0.85 });
  skin.colorNode = attribute('color', 'vec3').mul(mx_noise_float(positionLocal.mul(420)).mul(0.35).add(1));
  const materials = { shell: front.swallow(shellMaterial()), skin: front.swallow(skin) },
    r = random(12);
  const all = [
    [126, 9.6, 1],
    [44, -7.5, 0.86],
    [596, -8.2, 1.08],
  ].map(([along, side, size]) => {
    const { x, z } = roadPoint(along, side),
      t = makeTortoise(materials);
    t.body.scale.setScalar(size);
    return Object.assign(t, {
      home: { x, z },
      x,
      z,
      heading: r() * 6.3,
      want: 0,
      wait: r() * 5,
      walking: false,
      step: 0,
      shy: 0,
    });
  });
  all[0].body.name = 'tortoise';

  function move(t, dt, time) {
    const eye = ctx.camera.position,
      away = Math.hypot(eye.x - t.x, eye.z - t.z);
    t.body.visible = away < 45;
    if (!t.body.visible || t.body.parent !== group) return;
    t.wait -= dt;
    if (t.wait < 0) {
      t.walking = !t.walking;
      t.wait = t.walking ? r.range(4, 9) : r.range(3, 8);
      const back = Math.atan2(t.home.x - t.x, t.home.z - t.z);
      t.want = Math.hypot(t.home.x - t.x, t.home.z - t.z) > 1.1 ? back : t.heading + r.range(-1, 1);
    }
    const afraid = away < 1.9 && ctx.player?.onFoot;
    t.shy += ((afraid ? 1 : 0) - t.shy) * Math.min(1, dt * (afraid ? 5 : 0.8));
    const speed = t.walking && !afraid ? 0.055 : 0;
    t.heading += Math.atan2(Math.sin(t.want - t.heading), Math.cos(t.want - t.heading)) * Math.min(1, dt * 0.6) * (speed ? 1 : 0);
    t.x += Math.sin(t.heading) * speed * dt;
    t.z += Math.cos(t.heading) * speed * dt;
    t.step += speed * dt * 52;
    t.body.position.set(t.x, heightAt(t.x, t.z) - 0.004 * t.shy, t.z);
    t.body.rotation.y = t.heading;
    t.head.position.z = 0.088 - 0.034 * t.shy;
    t.head.rotation.set(0.12 * Math.sin(time * 0.6), 0.4 * Math.sin(time * 0.37 + t.home.x) * (1 - t.shy), 0);
    t.legs.forEach((leg, i) => {
      const phase = t.step + (i === 1 || i === 2 ? Math.PI : 0);
      leg.rotation.set(0.4 * Math.sin(phase) * (speed ? 1 : 0.3), 0, 0);
      leg.position.y = 0.036 + 0.006 * Math.max(0, Math.cos(phase)) * (speed ? 1 : 0);
    });
  }

  const group = new THREE.Group();
  group.add(...all.map((t) => t.body));
  return { group, held: all[0].body, update: (dt, time) => all.forEach((t) => move(t, dt, time)) };
}

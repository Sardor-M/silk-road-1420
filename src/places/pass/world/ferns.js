import * as THREE from 'three/webgpu';
import { attribute, positionLocal, sin, time, vec3 } from 'three/tsl';
import { random } from '../../../world/landscape/noise.js';

const FRONDS = [7, 12],
  LEAFLETS = 11;

/** One arching frond: a thin rib, and leaflets that are longest a third of the way out. */
function frond(put, from, out, side, long) {
  const at = (t) =>
    from
      .clone()
      .addScaledVector(out, long * t * (1 - 0.18 * t))
      .add(new THREE.Vector3(0, long * (0.55 * t - 0.95 * t * t), 0));
  for (let i = 0; i < LEAFLETS; i++) {
    const t = 0.12 + (0.86 * i) / LEAFLETS,
      a = at(t),
      b = at(t + 0.075),
      tip = at(Math.min(1, t + 0.1));
    const wide = long * 0.3 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.8)) ** 1.2;
    for (const s of [-1, 1]) put(a, b, tip.clone().addScaledVector(side, s * wide), t);
  }
  put(at(0).addScaledVector(side, 0.002), at(0).addScaledVector(side, -0.002), at(0.9), 0.4);
}

/** Maidenhair and wall ferns, rooted in the cracks where water comes out of the rock. */
export function createFerns(cracks, light, shadeLight, share) {
  const r = random(17),
    position = [],
    normal = [],
    color = [],
    index = [],
    roots = [],
    green = new THREE.Color();
  for (const crack of cracks) {
    if (r() > share || roots.some((o) => Math.hypot(o.x - crack.x, o.y - crack.y, o.z - crack.z) < 0.3)) continue;
    roots.push(crack);
    const from = new THREE.Vector3(crack.x, crack.y, crack.z),
      wall = new THREE.Vector3(crack.nx, 0, crack.nz),
      size = r.range(0.14, 0.38);
    for (let f = 0, n = Math.round(r.range(...FRONDS)); f < n; f++) {
      const out = wall.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, r.range(-1.25, 1.25)),
        side = new THREE.Vector3(-out.z, 0, out.x);
      const tint = r.range(0.7, 1.15);
      const put = (a, b, c, t) => {
        const first = position.length / 3;
        green.setRGB(0.055 * tint, 0.105 * tint, 0.022 * tint).multiplyScalar(0.7 + 0.8 * t);
        for (const p of [a, b, c]) {
          position.push(p.x, p.y, p.z);
          normal.push(out.x * 0.5, 0.86, out.z * 0.5);
          color.push(green.r, green.g, green.b, t * size);
        }
        index.push(first, first + 1, first + 2);
      };
      frond(put, from.clone().addScaledVector(side, r.range(-0.03, 0.03)), out, side, size * r.range(0.65, 1.1));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('leaf', new THREE.Float32BufferAttribute(color, 4));
  g.setIndex(index);
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.6 }),
    leaf = attribute('leaf', 'vec4');
  const sway = sin(time.mul(1.7).add(positionLocal.x.mul(5)).add(positionLocal.z.mul(7)))
    .mul(leaf.w)
    .mul(0.05);
  m.positionNode = positionLocal.add(vec3(sway, sway.mul(-0.4), sway.mul(0.6)));
  m.colorNode = leaf.rgb;
  m.aoNode = light.leaves;
  m.emissiveNode = leaf.rgb.mul(shadeLight(light.leaves, 1)).mul(1.2);
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'ferns';
  mesh.receiveShadow = true;
  return mesh;
}

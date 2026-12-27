import * as THREE from 'three/webgpu';
import { attribute, positionLocal, sin, time, vec3 } from 'three/tsl';
import { fbm, random } from '../../../world/landscape/noise.js';

/** Flowers of early summer. petals: how many; out and up: their tips; wide: half their width; all in metres. */
const KINDS = [
  { petals: 4, out: 0.036, up: 0.022, wide: 0.026, high: [0.2, 0.38], tint: [0.56, 0.035, 0.012], heart: 0.12 },
  { petals: 5, out: 0.017, up: 0.006, wide: 0.009, high: [0.1, 0.24], tint: [0.62, 0.4, 0.03], heart: 0.8 },
  { petals: 6, out: 0.03, up: -0.002, wide: 0.015, high: [0.18, 0.34], tint: [0.56, 0.53, 0.44], heart: 0.85 },
];
const STEM = [0.07, 0.1, 0.03];

/** Every spot of a patch: the kinds keep to their own patches, with a few strays. */
function place({ near, layer, edge, road, brookAt, isTrodden, heightAt }, keepOut, share) {
  const r = random(41),
    list = [];
  for (let k = 0; k < layer.edge.length; k++) {
    if (layer.edge[k] < 135 || layer.road[k] > 200 || r() > 0.9 * share) continue;
    const x = near.x0 + ((k % near.nx) + r()) * near.step,
      z = near.z0 + (Math.floor(k / near.nx) + r()) * near.step;
    const patch = fbm(x / 8, z / 8, 3, 61);
    if (r() > (patch - 0.06) * 2.6 || road(x, z) < 3.2 || brookAt(x, z) < 0.4 || edge(x, z) < 0.8 || isTrodden(x, z)) continue;
    if (keepOut.some((spot) => Math.hypot(x - spot.x, z - spot.z) < spot.r)) continue;
    const own = fbm(x / 13, z / 13, 2, 62) + r.range(-0.12, 0.12);
    list.push({ x, z, y: heightAt(x, z), kind: KINDS[own > 0.1 ? 0 : own > -0.12 ? 2 : 1] });
  }
  return list;
}

/** Poppies, buttercups and ox-eyes in the meadows beside the road. */
export function createFlowers(maps, keepOut, light, shadeLight, share) {
  const r = random(43),
    position = [],
    color = [];
  const put = (points, tints, high) =>
    points.forEach((p, i) => {
      position.push(...p);
      color.push(...tints[i], high);
    });
  for (const { x, y, z, kind } of place(maps, keepOut, share)) {
    const { petals, out, up, wide, tint, heart } = kind,
      high = r.range(...kind.high),
      size = r.range(0.8, 1.25),
      bright = r.range(0.75, 1.1);
    const lean = r() * 6.3,
      top = [x + Math.cos(lean) * high * 0.2, y + high, z + Math.sin(lean) * high * 0.2],
      outer = tint.map((c) => c * bright),
      inner = tint.map((c) => c * heart);
    put([[x - 0.004, y, z], [x + 0.004, y, z], top], [STEM, STEM, STEM], high);
    for (let i = 0; i < petals; i++) {
      const at = (turn, far, rise) => {
        const a = lean + ((i + turn) / petals) * Math.PI * 2;
        return [top[0] + Math.cos(a) * far * size, top[1] + rise * size, top[2] + Math.sin(a) * far * size];
      };
      const half = (Math.atan2(wide, out * 0.8) / (Math.PI * 2)) * petals,
        a = at(-half, Math.hypot(wide, out * 0.8), up * 0.8),
        b = at(half, Math.hypot(wide, out * 0.8), up * 0.8),
        tip = at(0, out * 1.1, up);
      put([top, a, tip, top, tip, b], [inner, outer, outer, inner, outer, outer], high);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      position.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute('petal', new THREE.Float32BufferAttribute(color, 4));
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.8 }),
    petal = attribute('petal', 'vec4');
  const sway = sin(time.mul(1.9).add(positionLocal.x.mul(0.8)).add(positionLocal.z))
    .mul(petal.w)
    .mul(0.06);
  m.positionNode = positionLocal.add(vec3(sway, 0, sway.mul(0.6)));
  m.colorNode = petal.rgb;
  m.emissiveNode = petal.rgb.mul(shadeLight(light.leaves, 1)).mul(1.2);
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'flowers';
  mesh.receiveShadow = true;
  mesh.userData.moves = true;
  return mesh;
}

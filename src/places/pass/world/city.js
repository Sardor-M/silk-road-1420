import * as THREE from 'three/webgpu';
import { attribute, normalWorldGeometry } from 'three/tsl';
import { random } from '../../../world/landscape/noise.js';
import { CITY, FLOOR } from './fields.js';

const PLASTER = [0.62, 0.5, 0.36],
  BRICK = [0.56, 0.42, 0.28],
  TURQUOISE = [0.006, 0.235, 0.32],
  SHADE = [0.13, 0.1, 0.09];
const K = 1.45; // larger than life, so that the first sight of it is a sight

/**
 * Samarkand from the last rise: garden walls, pale houses, and the domes that Timur left. A guess in its details and far
 * nearer than two days' ride, but the great buildings are those that stood in 1420: the Friday Mosque, Timur's tomb,
 * the new madrasa of Ulugh Beg and the small domes of Shah-i-Zinda. Metres; u runs to the rider's right, v toward the rider.
 */
export function createCity(air) {
  const P = [],
    N = [],
    C = [],
    I = [],
    r = random(1420),
    base = FLOOR + 5;
  function add(geometry, u, v, y, color, tone = 1) {
    const g = geometry,
      first = P.length / 3,
      p = g.attributes.position,
      n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      P.push(CITY.x + K * (u + p.getX(i)), base + K * (y + p.getY(i)), CITY.z + K * (v + p.getZ(i)));
      N.push(n.getX(i), n.getY(i), n.getZ(i));
      C.push(color[0] * tone, color[1] * tone, color[2] * tone, color === TURQUOISE ? 1 : 0);
    }
    for (const i of g.index.array) I.push(first + i);
  }
  const box = (u, v, w, h, d, color = PLASTER, y = 0, tone = 1) =>
    add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), u, v, y, color, tone);
  const tube = (u, v, r0, r1, h, color = BRICK, y = 0, tone = 1) =>
    add(new THREE.CylinderGeometry(r1, r0, h, 12).translate(0, h / 2, 0), u, v, y, color, tone);
  /** A tall drum with a swelling pointed dome. */
  function dome(u, v, radius, drum, y = 0) {
    tube(u, v, radius * 0.93, radius * 0.93, drum, BRICK, y);
    const outline = [
      [1.0, 0],
      [1.07, 0.22],
      [1.05, 0.48],
      [0.92, 0.8],
      [0.68, 1.1],
      [0.38, 1.36],
      [0.1, 1.56],
      [0, 1.66],
    ].map(([a, b]) => new THREE.Vector2(a * radius, b * radius));
    add(new THREE.LatheGeometry(outline, 18), u, v, y + drum, TURQUOISE);
  }
  /** A high gate with a dark arch, between two towers. */
  function portal(u, v, w, h, towers) {
    box(u, v, w, h, 6, PLASTER);
    box(u, v + 4, w * 0.56, h * 0.76, 4, SHADE);
    for (const s of [-1, 1]) {
      tube(u + s * (w / 2 + 2.4), v, 2.7, 2.0, towers, BRICK);
      tube(u + s * (w / 2 + 2.4), v, 2.9, 2.4, 3.4, TURQUOISE, towers);
    }
  }

  // the Friday Mosque
  portal(28, 4, 25, 40, 55);
  dome(28, -34, 16.5, 35);
  dome(7, -20, 6, 15);
  dome(50, -20, 6, 15);
  box(28, -18, 62, 12, 52, PLASTER, 0, 0.86);
  // Timur's tomb
  portal(-62, 16, 14, 20, 36);
  dome(-62, -10, 13, 27);
  box(-62, -8, 34, 12, 28, PLASTER, 0, 0.9);
  // the madrasa of Ulugh Beg, finished this year
  portal(-24, 30, 18, 26, 36);
  dome(-37, 12, 5, 13);
  dome(-11, 12, 5, 13);
  box(-24, 14, 36, 11, 28, PLASTER, 0, 1.05);
  // Shah-i-Zinda climbs its slope
  for (const [u, v, a, h] of [
    [68, -30, 4.8, 12],
    [77, -38, 4.2, 16],
    [86, -30, 4.5, 11],
  ])
    dome(u, v, a, h);

  for (let i = 0; i < 260; i++) {
    const u = (r() + r() - 1) * 98,
      v = r.range(-80, 70),
      h = r.range(4, 9) * (1 - Math.abs(u) / 220);
    box(u, v, r.range(6, 13), h + (v < -40 ? 5 : 0), r.range(7, 13), PLASTER, 0, r.range(0.52, 1.1));
  }
  // walls of clay with towers, and the gate where the road comes in
  for (let u = -104; u < 104; u += 13) {
    box(u + 6.5, 82 - Math.abs(u) * 0.1, 13.2, 9, 3, BRICK, 0, r.range(0.74, 0.86));
    tube(u, 83 - Math.abs(u) * 0.1, 2.8, 2.3, 12, BRICK, 0, 0.92);
  }
  portal(0, 86, 11, 17, 15);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('tint', new THREE.Float32BufferAttribute(C, 4));
  g.setIndex(I);
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.75, metalness: 0 }),
    tint = attribute('tint', 'vec4');
  m.colorNode = tint.rgb;
  m.emissiveNode = tint.rgb.mul(tint.a).mul(normalWorldGeometry.y.mul(0.35).add(0.22)); // glazed tiles also throw back the light of the sky
  air.apply(m, air.fade(6200));
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'samarkand';
  return mesh;
}

import * as THREE from 'three/webgpu';
import { clamp01, noise2, smoothstep } from '../../world/landscape/noise.js';

/** Ways of worn brick across the square: half their width, and the points they run through. */
const WAYS = [
  [
    2.9,
    [
      [-42, 107],
      [-40.5, 99],
      [-34, 78],
      [-22, 48],
      [-9, 22],
      [-2, 6],
    ],
  ],
  [
    1.7,
    [
      [58, 53],
      [41, 55],
      [29, 53.6],
      [9, 47],
      [-10, 40],
      [-20, 43],
    ],
  ],
  [
    1.6,
    [
      [8, 101],
      [7.4, 86],
      [8, 78],
      [8.4, 62],
      [5, 34],
      [2, 8],
    ],
  ],
];

/** Raises the share of brick in the ground along the ways. Feet and hooves have eaten into their edges. */
export function pave(geometry) {
  const { position, zone } = geometry.attributes,
    p = new THREE.Vector3(),
    near = new THREE.Vector3(),
    step = new THREE.Line3();
  const ways = WAYS.map(([half, points]) => {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      'centripetal',
    );
    return { half, points: curve.getSpacedPoints(Math.round(curve.getLength() / 3)) };
  });
  for (let i = 0; i < position.count; i++) {
    p.set(position.getX(i), 0, position.getZ(i));
    if (p.z > 108) continue;
    const worn = 0.9 * noise2(p.x / 5.3, p.z / 5.3, 61) + 0.5 * noise2(p.x / 1.9, p.z / 1.9, 62);
    const gone = smoothstep(0.42, 0.7, noise2(p.x / 6.1, p.z / 6.1, 63));
    let brick = 0;
    for (const { half, points } of ways) {
      let away = Infinity;
      for (let k = 1; k < points.length; k++) {
        away = Math.min(
          away,
          step
            .set(points[k - 1], points[k])
            .closestPointToPoint(p, true, near)
            .distanceTo(p),
        );
      }
      brick = Math.max(brick, smoothstep(half + 0.9, half - 0.7, away + worn));
    }
    zone.setZ(i, Math.max(zone.getZ(i), brick * (1 - 0.8 * gone)));
    zone.setX(i, clamp01(zone.getX(i) - 0.35 * brick));
  }
  return geometry;
}

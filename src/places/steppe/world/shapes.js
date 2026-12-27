import * as THREE from 'three/webgpu';
import { Builder } from '../../../world/landscape/builder.js';
import { noise2 } from '../../../world/landscape/noise.js';

const BALL = new THREE.IcosahedronGeometry(1, 3),
  ROUGH = new THREE.IcosahedronGeometry(1, 2);
const v = new THREE.Vector3(),
  n = new THREE.Vector3(),
  t = new THREE.Vector3(),
  side = new THREE.Vector3(),
  up = new THREE.Vector3(),
  a = new THREE.Vector3(),
  b = new THREE.Vector3();
const euler = new THREE.Euler(),
  turn = new THREE.Quaternion(),
  local = new THREE.Matrix4(),
  one = new THREE.Vector3();

/** The Builder with the round, uneven things of the steppe: limbs, bones and stones. Everything keeps the current place and tint. */
export class Shapes extends Builder {
  /** A bent tube through points [x, y, z, radius]; ends are closed. `flat` squashes it sideways. */
  tube(points, sides = 7, { info = [0, 0, 0, 0], flat = 1, steps = 3 } = {}) {
    const curve = new THREE.CatmullRomCurve3(
        points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
        false,
        'centripetal',
      ),
      rings = (points.length - 1) * steps,
      start = this.position.length / 3;
    side.set(0.31, 0.2, 0.93);
    for (let i = 0; i <= rings; i++) {
      const k = i / rings,
        at = k * (points.length - 1),
        j = Math.min(points.length - 2, Math.floor(at)),
        radius = points[j][3] + (points[j + 1][3] - points[j][3]) * (at - j);
      curve.getPoint(k, v);
      curve.getTangent(k, t);
      side.addScaledVector(t, -side.dot(t)).normalize();
      up.crossVectors(t, side);
      for (let s = 0; s <= sides; s++) {
        const c = Math.cos((s / sides) * 6.28319),
          d = Math.sin((s / sides) * 6.28319);
        n.set(0, 0, 0)
          .addScaledVector(side, c / flat)
          .addScaledVector(up, d)
          .normalize();
        this.vertex(
          [
            v.x + (side.x * c * flat + up.x * d) * radius,
            v.y + (side.y * c * flat + up.y * d) * radius,
            v.z + (side.z * c * flat + up.z * d) * radius,
          ],
          [n.x, n.y, n.z],
          [s / sides, k],
          info,
        );
      }
    }
    for (let i = 0; i < rings; i++)
      for (let s = 0; s < sides; s++) {
        const p = start + i * (sides + 1) + s,
          q = p + sides + 1;
        this.index.push(p, p + 1, q, p + 1, q + 1, q);
      }
    return this;
  }

  /** A stretched ball, pushed in and out by noise when `rough` is above 0; `flats` gives broken faces like split stone. */
  blob(x, y, z, rx, ry, rz, { rough = 0, flats = false, seed = 1, tilt = [0, 0, 0], info = [0, 0, 0, 0], fine = false } = {}) {
    const corner = (fine ? BALL : ROUGH).attributes.position;
    local.compose(v.set(x, y, z), turn.setFromEuler(euler.set(...tilt)), one.set(1, 1, 1));
    const at = (i, out) => {
      out.fromBufferAttribute(corner, i);
      const k =
        1 +
        rough *
          (noise2(out.x * 1.7 + seed * 3.1 + out.y, out.z * 1.7 - seed + out.y * 1.3, seed) +
            0.4 * noise2(out.x * 4 + seed, out.z * 4 + out.y * 4, seed + 5));
      out.multiplyScalar(k);
      if (flats) {
        out.x = Math.sign(out.x) * Math.min(Math.abs(out.x), 0.78 + 0.1 * noise2(seed, 1));
        out.y = Math.sign(out.y) * Math.min(Math.abs(out.y), 0.72);
        out.z = Math.sign(out.z) * Math.min(Math.abs(out.z), 0.8);
      }
      return out.set(out.x * rx, out.y * ry, out.z * rz).applyMatrix4(local);
    };
    for (let i = 0; i < corner.count; i += 3) {
      const p = [0, 1, 2].map((k) => at(i + k, new THREE.Vector3()));
      const face = a.subVectors(p[1], p[0]).cross(b.subVectors(p[2], p[0])).normalize().clone();
      const first = p.map((q, k) => {
        n.fromBufferAttribute(corner, i + k)
          .divide(one.set(rx, ry, rz))
          .normalize()
          .transformDirection(local);
        if (flats || rough > 0.12) n.lerp(face, 0.7).normalize();
        return this.vertex([q.x, q.y, q.z], [n.x, n.y, n.z], [0, 0], info);
      });
      this.index.push(...first);
      one.set(1, 1, 1);
    }
    return this;
  }
}

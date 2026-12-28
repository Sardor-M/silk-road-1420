import * as THREE from 'three/webgpu';
import {
  Fn,
  Loop,
  If,
  uniformArray,
  vec2,
  vec3,
  float,
  positionWorld,
  positionView,
  fract,
  max,
  min,
  abs,
  smoothstep,
  log,
  atan,
  sin,
  time,
} from 'three/tsl';

const AROUND = 18,
  REACH = 7.5;
const starSize = (p) => min(max(abs(p.x), abs(p.y)), abs(p.x).add(abs(p.y)).mul(Math.SQRT1_2));

/**
 * Light through the stars cut into the lids of a few lanterns, thrown on whatever is near. `lanterns`: positions of the flames.
 * The pattern is laid out on the lantern as on a globe map (Mercator), so every star keeps its shape.
 */
export function starlight(lanterns, normal) {
  const spots = uniformArray(
    lanterns.map((p) => new THREE.Vector4(p.x, p.y, p.z, 0)),
    'vec4',
  );
  return Fn(() => {
    const sum = float(0).toVar(),
      footprint = positionView.length().mul(0.0011);
    Loop(lanterns.length, ({ i }) => {
      const away = positionWorld.sub(spots.element(i).xyz).toVar(),
        far = away.length().toVar();
      If(far.lessThan(REACH), () => {
        const d = away.div(far.max(0.05)),
          up = d.y.clamp(-0.98, 0.98),
          climb = log(up.add(1).div(up.oneMinus())).mul(0.5);
        const k = AROUND / (2 * Math.PI),
          cell = vec2(atan(d.z, d.x), climb).mul(k),
          q = fract(cell).sub(0.5);
        // the edge is as soft as the flame is wide, and never finer than a pixel
        const soft = far
          .mul(0.012)
          .add(0.035)
          .add(footprint.div(far.max(0.2)).mul(k))
          .min(0.4);
        const star = smoothstep(soft, soft.negate(), starSize(q).sub(0.3));
        const small = smoothstep(soft, soft.negate(), abs(q.x).add(abs(q.y)).sub(1).abs().sub(0.13));
        const facing = normal.dot(d).negate().max(0),
          open = smoothstep(0.96, 0.86, abs(up)).mul(0.85).add(0.15);
        const fall = float(1)
          .div(far.mul(far).add(0.25))
          .mul(smoothstep(REACH, REACH * 0.5, far));
        const flicker = sin(time.mul(7.1).add(float(i).mul(9)))
          .mul(0.03)
          .add(sin(time.mul(2.7).add(float(i).mul(5))).mul(0.05))
          .add(1);
        sum.addAssign(max(star, small).mul(0.9).add(0.1).mul(open).mul(facing).mul(fall).mul(flicker));
      });
    });
    return vec3(1.0, 0.62, 0.32).mul(sum).mul(0.6);
  })();
}

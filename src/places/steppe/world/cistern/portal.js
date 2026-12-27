import { lerp } from '../../../../world/landscape/noise.js';
import { BED, DOOR, HALF, PORTAL, R, STEP, TALL, archY, sink } from './plan.js';

/** A wall across the stairs at x, facing +x, with a pointed opening. */
function archWall(b, x, half, y0, y1, arch, light) {
  const N = 20,
    flat = (z0, z1, ya, yb, yc, yd) =>
      b.quad([x, ya, -z0], [x, yb, -z1], [x, yd, -z1], [x, yc, -z0], [z0, ya, z1, yd], [light(ya), light(yb), light(yd), light(yc)]);
  const strip = (z0, z1, lo0, lo1) => {
    const s = b.position.length / 3;
    flat(z0, z1, lo0, lo1, y1, y1);
    b.uv.splice(s * 2, 8, z0, lo0, z1, lo1, z1, y1, z0, y1);
  };
  strip(-half, -HALF, y0, y0);
  strip(HALF, half, y0, y0);
  for (let i = 0; i < N; i++) {
    const z0 = -HALF + (STEP.width * i) / N,
      z1 = z0 + STEP.width / N;
    strip(z0, z1, archY(arch, z0), archY(arch, z1));
  }
}

/** The underside of a pointed vault from x0 to x1, with its side walls. */
function vault(b, x0, x1, arch, y0, light) {
  const N = 20,
    pts = [[-HALF, y0]];
  for (let i = 0; i <= N; i++) {
    const z = -HALF + (STEP.width * i) / N;
    pts.push([z, archY(arch, z)]);
  }
  pts.push([HALF, y0]);
  let run = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [z0, ya] = pts[i],
      [z1, yb] = pts[i + 1],
      l = Math.hypot(z1 - z0, yb - ya);
    b.quad(
      [x0, ya, z0],
      [x1, ya, z0],
      [x1, yb, z1],
      [x0, yb, z1],
      [x0, run, x1, run + l],
      [light(x0, ya), light(x1, ya), light(x1, yb), light(x0, yb)],
    );
    run += l;
  }
}

export function portal(b) {
  const { front: f, recess, back, half, top } = PORTAL,
    full = [1, 0, 0, 1],
    metres = (w, h) => [0, 0, w, h];
  const day = (y) => [y < 0 ? sink(y) * 0.8 : 1, y < -2.6 ? 1 : 0, 0, 1];
  archWall(b, f, half, -0.3, top, TALL, day);
  b.quad([f, -0.3, -half], [back, -0.3, -half], [back, top, -half], [f, top, -half], [0, 0, f - back, top], full);
  b.quad([back, -0.3, half], [f, -0.3, half], [f, top, half], [back, top, half], [0, 0, f - back, top], full);
  b.quad([back, 1, -half], [back, 1, half], [back, top, half], [back, top, -half], [0, 0, half * 2, top - 1], full);
  b.quad([back, top, half], [f, top, half], [f, top, -half], [back, top, -half], [0, 0, f - back, half * 2], [1, 0, 1, 1]);
  // a plain raised frame, a cornice and a row of bricks set on edge: no glazed tile
  const F = f + 0.09;
  b.box(f, 0, half - 0.52, F, top - 0.55, half - 0.02, { face: metres, info: full });
  b.box(f, 0, -half + 0.02, F, top - 0.55, -half + 0.52, { face: metres, info: full });
  b.box(f, top - 0.72, -half + 0.02, F, top - 0.22, half - 0.02, { face: metres, info: full, bottom: true });
  b.box(back + 0.1, top - 0.12, -half - 0.07, f + 0.16, top + 0.14, half + 0.07, { face: metres, info: full, bottom: true });
  for (let i = 0; i < 23; i++) {
    const z = -half + 0.14 + i * 0.245;
    b.box(f + 0.02, top - 0.22, z, f + 0.13, top - 0.12, z + 0.125, { face: metres, info: [0.9, 0, 0, 1], bottom: true });
  }
  // deep recess, then the door proper, then the passage to the pool
  vault(b, recess, f, TALL, BED, (x, y) => [lerp(0.42, 0.8, (x - recess) / (f - recess)) * sink(y), y < -2.6 ? 1 : 0, 0, 0.4]);
  archWall(b, recess, HALF, 9, TALL[0] + TALL[1], DOOR, () => [0.42, 0, 0, 0.3]);
  vault(b, R - 0.35, recess, DOOR, BED, (x, y) => [lerp(0.05, 0.3, ((x - R) / (recess - R)) ** 2) * sink(y), y < -2.4 ? 1 : 0.3, 0, 0]);
}

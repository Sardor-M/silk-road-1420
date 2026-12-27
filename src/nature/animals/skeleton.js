/** Turns joint angles into matrices, in flat arrays, for many animals a frame. */
const local = new Float32Array(12);

/** out = a * b for 3x4 matrices stored by rows. */
function multiply(out, o, a, i, b) {
  for (let r = 0; r < 3; r++) {
    const x = a[i + r * 4],
      y = a[i + r * 4 + 1],
      z = a[i + r * 4 + 2],
      w = a[i + r * 4 + 3];
    out[o + r * 4] = x * b[0] + y * b[4] + z * b[8];
    out[o + r * 4 + 1] = x * b[1] + y * b[5] + z * b[9];
    out[o + r * 4 + 2] = x * b[2] + y * b[6] + z * b[10];
    out[o + r * 4 + 3] = x * b[3] + y * b[7] + z * b[11] + w;
  }
}

/** Turn about a point: first z, then x, then y, with a size per axis. */
function turnAbout(m, [px, py, pz], ax, ay, az, sx, sy, sz) {
  const a = Math.cos(ax),
    b = Math.sin(ax),
    c = Math.cos(ay),
    d = Math.sin(ay),
    e = Math.cos(az),
    f = Math.sin(az);
  m[0] = (c * e + d * b * f) * sx;
  m[1] = (d * b * e - c * f) * sy;
  m[2] = d * a * sz;
  m[4] = a * f * sx;
  m[5] = a * e * sy;
  m[6] = -b * sz;
  m[8] = (c * b * f - d * e) * sx;
  m[9] = (d * f + c * b * e) * sy;
  m[10] = c * a * sz;
  m[3] = px - m[0] * px - m[1] * py - m[2] * pz;
  m[7] = py - m[4] * px - m[5] * py - m[6] * pz;
  m[11] = pz - m[8] * px - m[9] * py - m[10] * pz;
}

const root = new Float32Array(12);

/**
 * Writes an animal's bones into `out` from `at` on, 12 numbers a bone.
 * animal: { x, y, z, heading, pitch, roll, scale, angles (3 a bone), sizes (3 a bone) }
 */
export function writePose(out, at, { count, parents, pivots }, animal) {
  turnAbout(root, [0, 0, 0], animal.pitch, animal.heading, animal.roll, animal.scale, animal.scale, animal.scale);
  root[3] = animal.x;
  root[7] = animal.y;
  root[11] = animal.z;
  const { angles, sizes } = animal;
  for (let i = 0; i < count; i++) {
    const k = i * 3,
      p = parents[i];
    turnAbout(local, pivots[i], angles[k], angles[k + 1], angles[k + 2], sizes[k], sizes[k + 1], sizes[k + 2]);
    if (p < 0) multiply(out, at + i * 12, root, 0, local);
    else multiply(out, at + i * 12, out, at + p * 12, local);
  }
}

const angle = (y, z) => Math.atan2(z, y);
const near = (a) => (a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a);
const reachable = (v) => Math.acos(Math.min(1, Math.max(-1, v)));

/**
 * Bends a two-part leg so that its foot stands where it should. All joints are rest positions [x, y, z]; dy and dz move
 * the foot from its rest place. Returns the turns of the upper and the lower part.
 */
export function bendLeg(hip, knee, foot, dy, dz, out) {
  const l1 = Math.hypot(knee[1] - hip[1], knee[2] - hip[2]),
    l2 = Math.hypot(foot[1] - knee[1], foot[2] - knee[2]);
  const ty = foot[1] + dy - hip[1];
  const tz = foot[2] + dz - hip[2];
  const d = Math.min((l1 + l2) * 0.9995, Math.max(Math.abs(l1 - l2) * 1.001, Math.hypot(ty, tz)));
  const first = angle(knee[1] - hip[1], knee[2] - hip[2]),
    second = angle(foot[1] - knee[1], foot[2] - knee[2]);
  const side = Math.sign(near(first - angle(foot[1] - hip[1], foot[2] - hip[2]))) || 1;
  const a = angle(ty, tz) + side * reachable((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  const ky = l1 * Math.cos(a),
    kz = l1 * Math.sin(a),
    r = d / Math.hypot(ty, tz);
  out[0] = near(a - first);
  out[1] = near(near(angle(ty * r - ky, tz * r - kz) - second) - out[0]);
  return out;
}

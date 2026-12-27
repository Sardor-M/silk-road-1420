/** Lines on the map: lists of [x, z]. */

/** A smooth line through all the points, with a corner about every `step` metres. */
export function smooth(points, step = 6) {
  const out = [],
    at = (i) => points[Math.min(points.length - 1, Math.max(0, i))];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)],
      n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let q = 0; q < n; q++) {
      const t = q / n;
      out.push(
        [0, 1].map(
          (k) => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k]))),
        ),
      );
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

export function lengthOf(line) {
  let sum = 0;
  for (let i = 1; i < line.length; i++) sum += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  return sum;
}

/** The point `s` metres along a line, and the direction of travel there. */
export function pointAt(line, s) {
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1],
      dx = line[i][0] - ax,
      dz = line[i][1] - az,
      l = Math.hypot(dx, dz);
    if (s <= l || i === line.length - 1) return { x: ax + (dx * s) / l, z: az + (dz * s) / l, dx: dx / l, dz: dz / l };
    s -= l;
  }
  return null;
}

/** Whether a point lies inside a closed line. */
export function inside(x, z, line) {
  let is = false;
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [ax, az] = line[i],
      [bx, bz] = line[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) is = !is;
  }
  return is;
}

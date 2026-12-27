/**
 * Right half of a four-centred (Timurid) arch, from the springing to the apex.
 * A tight curve rises from the springing, then a flatter one runs to the point.
 * The two radii are fitted to photographs of the great arch.
 */
function halfArch(half, rise, steps) {
  const r = Math.min(half, rise) * 0.66,
    cx = half - r;
  // the longer the first curve turns, the flatter the second must be: find the turn that gives a gentle one
  const second = (turn) => {
    const k = -cx * Math.cos(turn) + rise * Math.sin(turn) - r;
    return k < -1e-6 ? (r * r - (cx * cx + rise * rise)) / (2 * k) : Infinity;
  };
  let lo = 0,
    hi = 1.4;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (second(m) < half * 1.7) lo = m;
    else hi = m;
  }
  const turn = lo,
    s = second(turn),
    R = s + r,
    dx = Math.cos(turn),
    dy = Math.sin(turn);
  const ox = cx - s * dx,
    oy = -s * dy;
  const end = Math.atan2(rise - oy, -ox);
  const pts = [],
    n1 = Math.max(3, Math.round(steps * 0.55)),
    n2 = Math.max(3, steps - n1);
  for (let i = 0; i <= n1; i++) {
    const a = (turn * i) / n1;
    pts.push([cx + r * Math.cos(a), r * Math.sin(a)]);
  }
  for (let i = 1; i <= n2; i++) {
    const a = turn + ((end - turn) * i) / n2;
    pts.push([ox + R * Math.cos(a), oy + R * Math.sin(a)]);
  }
  pts[pts.length - 1] = [0, rise];
  return pts;
}

/** Whole opening as a line: up the left side, over the point, down the right side. */
export function archPath({ x = 0, base, half, spring, apex, steps = 14 }) {
  const right = halfArch(half, apex - spring, steps);
  const left = right.map(([px, py]) => [x - px, spring + py]);
  const down = right
    .slice(0, -1)
    .reverse()
    .map(([px, py]) => [x + px, spring + py]);
  const line = [...left, ...down];
  if (spring - base > 1e-4) return [[x - half, base], ...line, [x + half, base]];
  return line;
}

/** Height of the curve above the springing at a distance from the centre line. */
export function archHeight(half, rise) {
  const pts = halfArch(half, rise, 40);
  return (x) => {
    const ax = Math.min(Math.abs(x), half);
    for (let i = 1; i < pts.length; i++) {
      if (pts[i][0] <= ax) {
        const [x0, y0] = pts[i - 1],
          [x1, y1] = pts[i];
        return y0 + ((y1 - y0) * (x0 - ax)) / (x0 - x1 || 1);
      }
    }
    return rise;
  };
}

/** Moves a line sideways. Positive is to the left of travel, which is outward for archPath. */
export function offsetPath(path, d) {
  const n = path.length;
  const normal = (i) => {
    const [ax, ay] = path[i],
      [bx, by] = path[i + 1],
      l = Math.hypot(bx - ax, by - ay);
    return [-(by - ay) / l, (bx - ax) / l];
  };
  return path.map(([x, y], i) => {
    const a = normal(Math.max(0, i - 1)),
      b = normal(Math.min(n - 2, i));
    const mx = a[0] + b[0],
      my = a[1] + b[1],
      k = (2 * d) / (mx * mx + my * my);
    return [x + mx * k, y + my * k];
  });
}

export function pathLengths(path) {
  const out = [0];
  for (let i = 1; i < path.length; i++) out.push(out[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  return out;
}
export const box2 = (x0, y0, x1, y1) => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

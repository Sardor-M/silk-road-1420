import { CLOTHS, COLORS, PAINT } from './mason.js';

const PARAPET = 0.42,
  THICK = 0.3;

/** One room or wing with a flat roof that people walk on, behind a low parapet. */
function wing(b, { x0, z0, x1, z1, h }, detail) {
  b.sides(x0, z0, x1, z1, -1.4, h, { lean: detail ? 0.06 : 0 });
  if (!detail) {
    b.level(x0, z0, x1, z1, h);
    return;
  }
  const t = THICK,
    roof = h - PARAPET,
    a = x0 + t,
    c = z0 + t,
    e = x1 - t,
    f = z1 - t,
    i = 0.06;
  const rim = [
    [x0 + i, z1 - i, a, f],
    [x1 - i, z1 - i, e, f],
    [x1 - i, z0 + i, e, c],
    [x0 + i, z0 + i, a, c],
  ];
  for (let k = 0; k < 4; k++) {
    const [ox, oz, ix, iz] = rim[k],
      [px, pz, jx, jz] = rim[(k + 1) % 4],
      long = Math.hypot(px - ox, pz - oz);
    b.face(
      [
        [ox, h, oz],
        [px, h, pz],
        [jx, h, jz],
        [ix, h, iz],
      ],
      [1.1, 1.1, 1.1, 1.1],
      [long, t],
      0,
      h + 0.4,
    );
    b.face(
      [
        [ix, h, iz],
        [jx, h, jz],
        [jx, roof, jz],
        [ix, roof, iz],
      ],
      [1, 1, 0.55, 0.55],
      [long, PARAPET],
      0,
      h + 0.4,
    );
  }
  b.level(a, c, e, f, roof, { edge: 0.8, shade: 0.62 });
}

/** A dark opening on a wall that faces +z (or -z), with a lintel. */
function opening(b, x, y, z, w, h, out, glow = PAINT) {
  const o = z + out * 0.03,
    a = x - (out * w) / 2,
    c = x + (out * w) / 2;
  b.paint(COLORS.dark).face(
    [
      [a, y, o],
      [c, y, o],
      [c, y + h, o],
      [a, y + h, o],
    ],
    [1, 1, 1, 1],
    [1, 1],
    glow,
  );
}

/** Posts and a light roof along the yard side of the rooms: the coolest place in summer. */
function porch(b, x0, x1, z, y, detail) {
  const deep = 2,
    high = y - 0.3;
  opening(b, (x0 + x1) / 2, 0.1, z, x1 - x0 - 0.3, high - 0.3, 1);
  b.paint(COLORS.wood, 1.2).block(x0, z, x1, z + deep, high - 0.16, high);
  const posts = detail > 1 ? Math.max(2, Math.round((x1 - x0) / 1.8)) : 2;
  for (let i = 0; i <= posts; i++) {
    const x = x0 + 0.12 + ((x1 - x0 - 0.24) * i) / posts;
    b.paint(COLORS.wood).sides(x - 0.07, z + deep - 0.2, x + 0.07, z + deep - 0.06, 0.1, high - 0.16, { kind: PAINT, foot: 0.8 });
  }
}

/** Steps from the yard up to a roof, against the left side of the yard. */
function stairs(b, x, z0, z1, top, detail) {
  const steps = detail > 1 ? 8 : 3;
  for (let i = 0; i < steps; i++) {
    const a = z0 + ((z1 - z0) * i) / steps;
    b.block(x, a, x + 0.8, z0 + ((z1 - z0) * (i + 1)) / steps, 0, (top * (i + 1)) / steps);
  }
}

function washing(b, r, x, z, y, long, detail) {
  for (const s of [0, long]) b.paint(COLORS.wood).sides(x + s - 0.04, z - 0.04, x + s + 0.04, z + 0.04, y, y + 1.9, { kind: PAINT });
  const count = Math.max(2, Math.round(long / 0.95));
  for (let i = 0; i < count; i++) {
    if (r() < 0.2) continue;
    const a = x + ((i + 0.1) * long) / count,
      c = a + (long / count) * r.range(0.5, 0.85),
      low = y + 1.75 - r.range(0.7, 1.35),
      drift = r.range(-0.1, 0.22);
    const cloth = [
      [a, low, z + drift],
      [c, low, z + drift * 0.6],
      [c, y + 1.78, z],
      [a, y + 1.78, z],
    ];
    b.paint(r.pick(CLOTHS)).face(cloth, [0.85, 0.85, 1, 1], [1, 1], PAINT);
    if (detail > 1) b.face([cloth[1], cloth[0], cloth[3], cloth[2]], [0.8, 0.8, 0.9, 0.9], [1, 1], PAINT);
  }
}

/** Life on a roof: bedding and carpets, fruit laid out to dry, fodder, brushwood, a hatch, now and then a dome. */
function roofLife(b, clay, r, { x0, z0, x1, z1, h }, detail) {
  const y = h - PARAPET + 0.02,
    w = x1 - x0 - 1.6,
    d = z1 - z0 - 1.6;
  if (w < 1.2 || d < 1.2) return;
  const spot = () => [x0 + 0.8 + r() * w, z0 + 0.8 + r() * d];
  const rug = (rgb, long, wide, thick = 0.04) => {
    const [x, z] = spot(),
      a = Math.min(long, w) / 2,
      c = Math.min(wide, d) / 2;
    const cx = Math.min(Math.max(x, x0 + 0.8 + a), x1 - 0.8 - a),
      cz = Math.min(Math.max(z, z0 + 0.8 + c), z1 - 0.8 - c);
    b.paint(rgb, r.range(0.8, 1.05)).block(cx - a, cz - c, cx + a, cz + c, y, y + thick, { kind: PAINT });
  };
  const roll = r();
  if (roll < 0.13 && w > 2.4 && d > 2.4) {
    const s = Math.min(w, d) * 0.5;
    b.paint(clay, 1.08).round(
      (x0 + x1) / 2,
      (z0 + z1) / 2,
      [
        [s, y - 0.1],
        [s, y + 0.35],
      ],
      detail > 1 ? 16 : 8,
    );
    b.dome((x0 + x1) / 2, (z0 + z1) / 2, y + 0.35, s, detail > 1 ? 16 : 8, { height: 0.85 });
    return;
  }
  if (roll < 0.4) {
    const [x, z] = spot(),
      s = r.range(0.7, 1.2);
    b.paint(r.pick([COLORS.straw, COLORS.straw, COLORS.brush]), r.range(0.85, 1.15));
    b.round(
      x,
      z,
      [
        [s, y],
        [s * 0.95, y + 0.4],
        [s * 0.6, y + 0.95],
        [0.03, y + 1.25],
      ],
      detail > 1 ? 9 : 6,
      PAINT,
    );
  }
  if (roll > 0.25 && roll < 0.6) rug(COLORS.apricot, r.range(1.4, 2.6), r.range(1, 1.7));
  if (roll > 0.5) rug(r.pick(CLOTHS), r.range(1.8, 2.8), r.range(1.1, 1.6));
  if (roll > 0.72 && w > 3) washing(b, r, x0 + 0.9, z0 + 0.8 + r() * d, y, Math.min(w, 5) - 0.2, detail);
  if (roll > 0.9 || roll < 0.2) {
    const [x, z] = spot();
    b.paint(clay, 0.95).block(x - 0.55, z - 0.55, x + 0.55, z + 0.55, y, y + 0.75);
    if (detail > 1) opening(b, x, y + 0.1, z + 0.55, 0.7, 0.55, 1);
  }
}

function yard(b, r, { x0, z0, x1, z1 }, trees, detail) {
  const w = x1 - x0,
    d = z1 - z0;
  if (w > 3.5 && d > 3.5 && r() < 0.62) {
    trees.push({
      x: x0 + w * r.range(0.4, 0.7),
      z: z0 + d * r.range(0.45, 0.75),
      kind: r.pick(['apricot', 'mulberry', 'apricot']),
      height: r.range(5.4, 8.4),
    });
  }
  if (w > 5 && r() < 0.45) washing(b, r, x0 + w * 0.3, z0 + d * 0.7, 0.2, Math.min(4.5, w * 0.55), detail);
  if (r() < 0.6) {
    const x = x1 - 1.1,
      z = z1 - 1;
    b.paint(COLORS.brick, 0.75).round(
      x,
      z,
      [
        [0.5, 0],
        [0.55, 0.5],
        [0.36, 0.85],
        [0.25, 0.8],
      ],
      detail > 1 ? 10 : 6,
    );
  }
  if (w > 6 && d > 6 && r() < 0.4) {
    const x = x0 + w * 0.5,
      z = z0 + d * 0.55,
      s = r.range(0.9, 1.5);
    b.paint(COLORS.brick).block(x - s - 0.25, z - s - 0.25, x + s + 0.25, z + s + 0.25, 0, 0.3, { kind: PAINT });
    b.paint(COLORS.water).level(x - s, z - s, x + s, z + s, 0.31, { kind: PAINT });
  }
  for (let i = 0; i < 3; i++) {
    if (r() < 0.4) continue;
    const x = r.range(x0 + 0.7, x1 - 0.7),
      z = r.range(z0 + 0.6, z1 - 0.7),
      s = r.range(0.25, 0.5);
    b.paint(r.pick([COLORS.brush, COLORS.straw, ...CLOTHS]), 0.9).block(x - s * 1.5, z - s, x + s * 1.5, z + s, 0.1, 0.12 + s * r(), {
      kind: PAINT,
    });
  }
}

/**
 * A courtyard house on a plot `w` by `d` metres, its gate toward +z: blind walls to the lane, rooms round a yard.
 * `trees` collects what grows in the yard. detail: 0 from a kilometre, 1 from the air, 2 from the next roof.
 */
export function house(b, { w, d }, r, detail, trees) {
  const X = w / 2,
    Z = d / 2,
    shade = r.range(0.84, 1.16),
    clay = [shade * 1.03, shade * r.range(0.97, 1), shade * r.range(0.84, 0.96)],
    storey = r.range(3.1, 3.7);
  b.seed = r();
  b.paint(clay);
  const back = Math.min(r.range(4.2, 5.4), d * 0.42),
    room = (share, size) => (r() < share ? Math.min(size, w * 0.3) : 0);
  const left = room(0.75, r.range(3.4, 4.4)),
    right = room(0.5, r.range(3.2, 4.2)),
    front = d > 13 && r() < 0.55 ? r.range(3.2, 4) : 0;
  const upper = r() < 0.34 ? r.range(2.6, 2.9) : 0;
  const open = { x0: -X + (left || 0.4), x1: X - (right || 0.4), z0: -Z + back, z1: Z - (front || 0.4) };
  const wings = [{ x0: -X, z0: -Z, x1: X, z1: open.z0, h: storey + r.range(0.1, 0.5) }];
  if (left) wings.push({ x0: -X, z0: open.z0, x1: open.x0, z1: open.z1, h: storey });
  if (right) wings.push({ x0: open.x1, z0: open.z0, x1: X, z1: open.z1, h: storey - r.range(0.1, 0.4) });
  if (front) wings.push({ x0: -X, z0: open.z1, x1: X, z1: Z, h: storey + r.range(-0.3, 0.2) });
  for (const part of wings) wing(b, part, detail);
  const wall = r.range(2.3, 2.8);
  if (!left) b.block(-X, open.z0, open.x0, open.z1, -1.4, wall);
  if (!right) b.block(open.x1, open.z0, X, open.z1, -1.4, wall);
  if (!front) b.block(-X, open.z1, X, Z, -1.4, wall);

  b.paint(clay, 0.86).level(open.x0, open.z0, open.x1, open.z1, 0.16, { edge: detail ? 1.3 : 0, shade: 0.42 });
  if (!detail) {
    if (r() < 0.5) trees.push({ x: (open.x0 + open.x1) / 2, z: (open.z0 + open.z1) / 2, kind: 'apricot', height: r.range(5, 7) });
    return;
  }
  opening(b, (open.x0 + open.x1) / 2, 0, Z, 1.3, 2, 1);
  const wide = open.x1 - open.x0;
  if (wide > 3.5) porch(b, open.x0 + (left ? 0 : 0.3), open.x1 - 1, open.z0, wings[0].h - 0.3, detail);
  if (open.z1 - open.z0 > 4) {
    b.paint(clay, 0.97);
    stairs(b, open.x1 - 0.8, open.z0 + 0.4, open.z0 + 3.9, wings[0].h - PARAPET, detail);
  }
  if (upper) {
    const over = front ? wings.at(-1) : wings[0],
      half = r.range(0.4, 0.62) * w,
      y = over.h - PARAPET,
      x = r.pick([-X, X - half]);
    b.paint(clay, 1.04);
    const top = { ...over, x0: x, x1: x + half, h: over.h + upper };
    wing(b, top, detail);
    for (const [z, out] of [
      [top.z1, 1],
      [top.z0, -1],
    ]) {
      const n = Math.max(1, Math.floor(half / 2.4));
      for (let i = 0; i < n; i++) opening(b, x + ((i + 0.5) * half) / n, y + 0.95, z, 1, 1.25, out, r() < 0.45 ? r.range(0.4, 1.1) : PAINT);
    }
    roofLife(b, clay, r, top, detail);
  } else roofLife(b, clay, r, wings[0], detail);
  for (const part of wings.slice(1)) if (!upper || part !== wings.at(-1) || !front) roofLife(b, clay, r, part, detail);
  yard(b, r, open, trees, detail);
}

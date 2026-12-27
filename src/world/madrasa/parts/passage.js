import { EAST, Frame, NORTH, SOUTH } from '../kit/builder.js';
import { archPath } from '../kit/arch.js';
import { band, rect, reveal, slab, strip, wall } from '../kit/walls.js';
import { ARCH, DADO, FLOOR, PASSAGE as P, STEPS as S } from '../plan.js';

const LEN = P.from - P.to,
  LOW = { spring: 5.6, apex: 8.4 };

/** The way through: a lined, vaulted passage with ribs and lamp niches, open at both ends. */
export function buildPassage(b) {
  const f = new Frame([0, 0, P.from], EAST),
    tall = 3.0; // a high porch first, then the lower passage
  const high = archPath({ base: FLOOR, half: P.half, spring: P.spring, apex: P.apex, steps: 16 });
  const low = archPath({ base: FLOOR, half: P.half, spring: LOW.spring, apex: LOW.apex, steps: 12 });
  reveal(b, 'girih_stars', f, high, 0, -tall, { ao1: 0.62, steps: 3, scale: 0.7 });
  wall(
    b,
    'bannai_net',
    f,
    [
      ...archPath({ base: LOW.spring, half: P.half, spring: P.spring, apex: P.apex, steps: 16 }),
      ...archPath({ base: LOW.spring, half: P.half, spring: LOW.spring, apex: LOW.apex, steps: 12 }).reverse(),
    ],
    [],
    { n: -tall, ao: 0.6, uv: (x, y) => [x / 0.7, y / 0.7] },
  );
  const inner = f.moved(0, 0, -tall),
    len = LEN - tall;
  reveal(b, 'brick_plain', inner, low, 0, -len, { steps: 8, ao0: 0.5, ao1: 0.5 });
  strip(b, 'marble', inner, low, -0.0, 0.16, 0, 0.09, { uvScale: 1 });
  // ribs
  for (let i = 1; i < 4; i++) {
    const n = -(len * i) / 4,
      rib = archPath({ base: FLOOR, half: P.half - 0.14, spring: LOW.spring, apex: LOW.apex - 0.16, steps: 12 });
    reveal(b, 'brick_plain', inner, rib, n + 0.3, n - 0.3, { ao0: 0.5, ao1: 0.5 });
    const ring = [...low, ...rib.slice().reverse()];
    wall(b, 'brick_plain', inner, ring, [], { n: n + 0.3, ao: 0.5 });
    wall(
      b,
      'brick_plain',
      new Frame(inner.at(0, 0, n - 0.3), [0, 0, -1]),
      ring.map(([x, y]) => [-x, y]),
      [],
      { ao: 0.5 },
    );
  }
  for (const s of [-1, 1]) {
    const g = new Frame([s * P.half, 0, P.from], s < 0 ? NORTH : SOUTH),
      a = s < 0 ? 0 : -LEN,
      c = s < 0 ? LEN : 0;
    slab(b, 'marble', g, a, FLOOR, c, DADO - 0.1, 0, 0.06, { bevel: 0.02 });
    const y = LOW.spring - 0.35;
    band(b, 'mosaic_border', g, [a, y], [c, y], 0.42, 0, 0.05);
  }
  const floor = b.sheet('paving');
  let prev = null;
  for (let i = 0; i <= 10; i++) {
    const z = P.from - (LEN * i) / 10,
      row = [-P.half, P.half].map((x) => floor.add([x, FLOOR, z], [0, 1, 0], x, -z, i === 0 ? 0.8 : 0.5));
    if (prev) floor.quad(prev[0], prev[1], row[1], row[0]);
    prev = row;
  }
}

/** Marble floor of the iwan and the shallow steps down to the square, between two cheek walls. */
export function buildSteps(b) {
  const s = b.sheet('marble'),
    rise = FLOOR / S.count;
  const top = (x0, z0, x1, z1, y, material = 'marble', back = 1) => {
    const m = b.sheet(material),
      n = Math.ceil((z1 - z0) / 1.8);
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const z = z1 + ((z0 - z1) * i) / n,
        row = [x0, x1].map((x) => m.add([x, y, z], [0, 1, 0], x, -z, 1 + ((back - 1) * i) / n));
      if (prev) m.quad(prev[0], prev[1], row[1], row[0]);
      prev = row;
    }
  };
  top(-ARCH.half - 0.05, -ARCH.depth, ARCH.half + 0.05, 0.0, FLOOR, 'marble', 0.62);
  for (let i = 0; i < S.count; i++) {
    const y = FLOOR - rise * i,
      z0 = i === 0 ? 0 : S.front + S.tread * (i - 1),
      z1 = S.front + S.tread * i,
      nose = 0.035;
    const f = new Frame([0, 0, z1], EAST);
    top(-S.half, z0 - 0.02, S.half, z1, y);
    rect(b, 'marble', f, -S.half, y - 0.07, S.half, y, { n: nose });
    s.quad(
      ...[
        [-S.half, 0],
        [S.half, 0],
        [S.half, nose],
        [-S.half, nose],
      ].map(([x, n]) => s.add([x, y, z1 + n], [0, 1, 0], x, -z1 - n)),
    );
    s.quad(
      ...[
        [-S.half, 0],
        [S.half, 0],
        [S.half, nose],
        [-S.half, nose],
      ].map(([x, n]) => s.add([x, y - 0.07, z1 + n], [0, -1, 0], x, -z1 - n, 0.5)),
    );
    rect(b, 'marble', f, -S.half, y - rise - (i === S.count - 1 ? 0.3 : 0), S.half, y - 0.07, { ao: 0.75 });
  }
  const end = S.front + S.tread * (S.count - 1) + 0.25;
  for (const d of [-1, 1]) {
    const x0 = d > 0 ? S.half : -S.half - 1.5,
      x1 = x0 + 1.5;
    for (const [grow, y0, y1] of [
      [0.12, -0.3, 0.42],
      [0, 0.42, FLOOR - 0.1],
      [0.1, FLOOR - 0.1, FLOOR + 0.12],
    ]) {
      block(b, x0 - grow, y0, x1 + grow, y1, end + grow);
    }
  }
}
/** A solid that stands against the portal: front, two sides and a top. */
function block(b, x0, y0, x1, y1, z1) {
  slab(b, 'marble', new Frame([0, 0, 0], EAST), x0, y0, x1, y1, 0.3, z1, { bevel: 0.04 });
}

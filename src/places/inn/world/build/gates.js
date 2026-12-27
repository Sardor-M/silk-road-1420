import { BACK, COURT, GATE, HEIGHT, INN } from '../../layout.js';
import { straps } from '../../../../world/bazaar/goods/pieces.js';
import { archFill, archRing, archWall, block, box, face, floor, lathe, lowDome, parapet, surround, vault } from './parts.js';
import { hangingLantern, lampNiche } from './lamps.js';

/** Vaulted way through a wing: brick ribs with a shallow bay between each two, lamps in the bays. */
function passage(k, { half, spring, rise, z0, z1, wall }) {
  const n = Math.max(1, Math.round((z0 - z1) / 2.75)),
    step = (z0 - z1) / n,
    rib = 0.6,
    deep = 0.32,
    aw = half * 2;
  for (let i = 0; i <= n; i++) {
    const z = i === n ? z1 + rib : z0 - i * step;
    k.tile('brick_plain', archWall({ w: aw + 1.4, h: spring + rise + 0.6, aw, spring, rise, depth: rib }), 0, 0, z);
    archRing(k, 'brick_plain', aw + 0.02, spring, rise, 0.05, 0, 0, z);
    archRing(k, 'brick_plain', aw + 0.02, spring, rise, 0.05, 0, 0, z - rib);
    if (i === n) break;
    const d = step - rib,
      zz = z - rib;
    k.tile('weave_brick', vault(aw + deep * 2, spring, rise + deep, d), 0, 0, zz);
    for (const s of [-1, 1]) {
      face(k, 'bow_brick', d, spring + 0.01, s * (half + deep), 0, zz - d / 2, (-s * Math.PI) / 2);
      block(k, 'brick_plain', deep, 0.45, d, s * (half + deep / 2), 0, zz - d / 2);
      lampNiche(k, s * (half + deep - 0.01), 1.55, zz - d / 2, { turn: (-s * Math.PI) / 2 });
    }
  }
  const mid = (z0 + z1) / 2,
    d = z0 - z1;
  for (const s of [-1, 1]) {
    k.block(s * (half + wall / 2), 0, mid, wall, spring + 1, d);
    k.collideBox(s * (half + wall / 2), mid, wall, d);
  }
  k.block(0, spring + rise + 0.2, mid, aw + 2 * wall, 1.2, d);
}

/** Bands of carved brick around three sides of a gate, between ropes. y0 is where they start. */
function frame(k, { outer, width, y0, top, z }) {
  const h = top - y0,
    x = outer - width / 2,
    name = 'star_band';
  for (const s of [-1, 1]) {
    face(k, name, width, h - width, s * x, y0, z);
    for (const q of [-1, 1])
      k.tile('rope_band', box(h, 0.24, 0.1, { bevel: 0.02 }), s * x + q * (width / 2 + 0.12) + 0.12, y0 + h / 2, z, [0, 0, Math.PI / 2]);
  }
  face(k, name, outer * 2, width, 0, top - width, z);
  k.tile('rope_band', box(outer * 2 + 0.48, 0.24, 0.1, { bevel: 0.02 }), 0, top, z);
  k.tile('rope_band', box((outer - width) * 2, 0.24, 0.1, { bevel: 0.02 }), 0, top - width - 0.24, z);
}

/** Round column set in the corner of the gate, standing on a jar-shaped foot, as old as brick building here. */
function cornerColumn(k, x, z, h, r = 0.42) {
  k.tile(
    'brick_plain',
    lathe(
      [
        [r * 1.35, 0],
        [r * 1.35, 0.5],
        [r * 1.05, 0.62],
        [r * 1.3, 0.95],
        [r * 1.2, 1.3],
        [r * 0.85, 1.5],
        [r, 1.6],
      ],
      22,
    ),
    x,
    0,
    z,
  );
  k.tile(
    'weave_brick',
    lathe(
      [
        [r, 1.6],
        [r * 0.94, h - 0.7],
      ],
      22,
    ),
    x,
    0,
    z,
  );
  k.tile(
    'brick_plain',
    lathe(
      [
        [r * 0.94, h - 0.7],
        [r * 1.15, h - 0.6],
        [r, h - 0.5],
        [r * 1.35, h - 0.1],
        [r * 1.35, h],
      ],
      22,
    ),
    x,
    0,
    z,
  );
}

/** The great gate toward the road. The frame faces east. */
export function buildGate(site, kit) {
  const k = kit('gate', 0, GATE.front, 0),
    H = GATE.height,
    W = GATE.half,
    aw = 8.0,
    spring = 5.5,
    rise = 4.3,
    deep = 2.8,
    half = GATE.passage;
  k.tile('brick_plain', archWall({ w: W * 2, h: H, aw, spring, rise, depth: deep, n: 22 }));
  block(k, 'brick_plain', 0.16, 0.8, 0.16, W, 0, 0);
  for (const s of [-1, 1]) {
    cornerColumn(k, s * (W - 0.05), -0.05, H - 0.5);
    block(k, 'brick_plain', W - aw / 2, 0.8, 0.22, (s * (W + aw / 2)) / 2, 0, 0.1);
  }
  frame(k, { outer: 6.55, width: 1.5, y0: 1.0, top: H - 0.95, z: 0.05 });
  // writing over the arch, patterned brick in its corners
  face(k, 'kufic_brick', 8.8, 1.32, 0, 10.62, 0.06);
  k.tile('rope_band', box(9.2, 0.24, 0.12, { bevel: 0.02 }), 0, 10.36, 0.05);
  k.tile('rope_band', box(9.2, 0.24, 0.12, { bevel: 0.02 }), 0, 11.94, 0.05);
  surround(k, 'weave_brick', { w: 9.1, h: 10.36, aw: aw + 0.02, spring, rise, depth: 0.07 }, 0, 0, 0.075);
  archRing(k, 'brick_plain', aw + 0.1, spring, rise, 0.11, 0, 0, 0.09);
  block(k, 'fort_brick', W * 2 + 0.5, 0.5, 1.4, 0, H - 0.55, -0.6);
  parapet(k, W * 2 + 0.2, 0.9, 0.7, 0, H - 0.05, -0.5);
  face(k, 'fort_brick', W * 2, H - HEIGHT.roof, 0, HEIGHT.roof, -deep - 0.01, Math.PI);

  // back of the deep arch: the way in, a lit lattice over it, benches of brick at the sides
  const inW = half * 2,
    s2 = 3.35,
    r2 = 2.1,
    z = -deep;
  k.tile(
    'bow_brick',
    archWall({ w: aw, h: spring + rise, aw: inW, spring: s2, rise: r2, depth: 0.5, n: 18, sides: false }),
    0,
    0,
    z + 0.02,
  );
  surround(k, 'star_band', { w: inW + 1.5, h: s2 + r2 + 0.55, aw: inW + 0.02, spring: s2, rise: r2 }, 0, 0, z + 0.09);
  archRing(k, 'brick_plain', inW + 0.06, s2, r2, 0.09, 0, 0, z + 0.1);
  k.tile('rope_band', box(inW + 1.6, 0.24, 0.14, { bevel: 0.02 }), 0, s2 + r2 + 0.55, z + 0.05);
  k.solid(archFill({ aw: 2.2, spring: 1.0, rise: 1.0 }), { layer: 'lattice', glow: 0.8 }, 0, 6.55, z + 0.06);
  archRing(k, 'brick_plain', 2.26, 1.0, 1.02, 0.08, 0, 6.55, z + 0.07);
  block(k, 'brick_plain', 2.6, 0.12, 0.3, 0, 6.43, z + 0.12);
  k.glow(0, 7.2, z + 0.7, 7, 7);
  for (const s of [-1, 1]) {
    block(k, 'brick_plain', 0.75, 0.5, 2.2, s * 3.6, 0, -1.45);
    for (const q of [-0.75, -2.0]) lampNiche(k, s * (aw / 2 - 0.005), 1.75, q, { turn: (-s * Math.PI) / 2, real: q < -1 });
    k.collideBox((s * (W + 3.2)) / 2, -deep / 2, W - 3.2, deep);
    k.block((s * (W + aw / 2)) / 2, 0, -deep / 2, W - aw / 2, H, deep);
  }
  hangingLantern(k, 0, 5.75, -1.3, 9.6, { size: 3.0, intensity: 42, range: 22 });

  passage(k, { half, spring: s2, rise: r2, z0: z - 0.4, z1: COURT.east - GATE.front, wall: 1.7 });
  for (const q of [-4.6, -7.4, -10.0]) hangingLantern(k, 0, 4.05, q, 5.5, { size: 1.5, intensity: 9, range: 9, kind: q === -7.4 ? 0 : 1 });
  // leaves of the gate, folded back against the walls
  for (const s of [-1, 1]) {
    const leaf = k.within(s * (half + 0.3), 0, z - 2.02, (-s * Math.PI) / 2);
    leaf.tile('door', unit(box(2.05, 3.5, 0.1, { bevel: 0.01 }), 2.05, 3.5), 0, 0.08, 0.12);
    for (const y of [0.5, 1.7, 2.9]) {
      leaf.solid(box(1.95, 0.09, 0.02), { layer: 'hammered', tint: 0x5a5046, metal: 1, rough: 1.6 }, 0, y, 0.175);
      for (let i = -4; i <= 4; i++)
        leaf.detail(
          lathe(
            [
              [0.035, 0],
              [0.03, 0.02],
              [0, 0.03],
            ],
            8,
          ),
          { layer: 'hammered', tint: 0x6a5c4a, metal: 1, rough: 1.5 },
          i * 0.22,
          y + 0.045,
          0.185,
          [Math.PI / 2, 0, 0],
        );
    }
  }
  straps(k, half + 0.2, 2.3, -9.1, { n: 5 });
  const over = { y: HEIGHT.roof + 0.6, z: (INN.east + COURT.east) / 2 - GATE.front + 0.4, deep: INN.east - COURT.east + 2 };
  floor(k, 'brick_roof', W * 2, over.deep, 0, over.y, over.z);
  for (const s of [-1, 1]) face(k, 'fort_brick', over.deep, 0.65, s * W, HEIGHT.roof - 0.05, over.z, (s * Math.PI) / 2);
  lowDome(k, 0, over.y, -7.2, 2.9);

  // toward the court: a lower arch in a plain frame
  const c = kit('gate-court', 0, COURT.east, Math.PI);
  courtArch(c, { w: 9.2, h: 8.3, aw: inW, spring: s2, rise: r2 });
}

/** The inner face of a gateway: arch, patterned corners, one star band across the top. */
function courtArch(k, { w, h, aw, spring, rise, front = 0.35 }) {
  k.tile('brick_plain', archWall({ w, h, aw, spring, rise, depth: front + 0.5, n: 18 }), 0, 0, front);
  surround(k, 'weave_brick', { w: aw + 1.3, h: spring + rise + 0.5, aw: aw + 0.02, spring, rise }, 0, 0, front + 0.06);
  archRing(k, 'brick_plain', aw + 0.06, spring, rise, 0.08, 0, 0, front + 0.07);
  k.tile('rope_band', box(aw + 1.5, 0.24, 0.12, { bevel: 0.02 }), 0, spring + rise + 0.5, front);
  const y = spring + rise + 0.85,
    room = h - y - 0.35;
  if (room > 0.8) face(k, 'star_band', w - 0.9, Math.min(1.5, room), 0, y, front + 0.03);
  for (const s of [-1, 1]) {
    k.tile('rope_band', box(h - 0.4, 0.24, 0.1, { bevel: 0.02 }), s * (w / 2 - 0.22) + 0.12, h / 2 - 0.2, front, [0, 0, Math.PI / 2]);
    lampNiche(k, s * (aw / 2 + 0.85), 1.6, front + 0.005, { real: true });
  }
  parapet(k, w + 0.16, 0.3, 1.0, 0, h - 0.05, front - 0.45);
  face(k, 'fort_brick', w, h - HEIGHT.roof, 0, HEIGHT.roof, front - 0.95, Math.PI);
}

/** The small gate at the back, where the road goes on. */
export function buildBackGate(site, kit) {
  const depth = COURT.west - INN.west,
    aw = BACK.passage * 2,
    spring = 3.05,
    rise = 1.75,
    w = BACK.half * 2;
  const inner = kit('back-gate', BACK.x, COURT.west, 0);
  courtArch(inner, { w, h: BACK.height, aw, spring, rise });
  passage(inner, { half: BACK.passage, spring, rise, z0: -0.1, z1: -depth, wall: BACK.half - BACK.passage });
  hangingLantern(inner, 0, 3.75, -depth / 2, 4.95, { size: 1.5, intensity: 10, range: 9 });
  floor(inner, 'brick_roof', w, depth, 0, HEIGHT.roof + 0.4, -depth / 2);
  for (const s of [-1, 1])
    face(inner, 'fort_brick', depth, BACK.height - HEIGHT.roof, s * BACK.half, HEIGHT.roof, -depth / 2, (s * Math.PI) / 2);
  courtArch(kit('back-gate', BACK.x, INN.west, Math.PI), { w, h: BACK.height, aw, spring, rise, front: 0.8 });
}

/** The door texture covers one leaf, so its coordinates run from 0 to 1. */
function unit(shape, w, h) {
  const uv = shape.p.reduce((list, _, i) => (i % 3 ? list : [...list, shape.p[i] / w + 0.5, shape.p[i + 1] / h]), []);
  return { ...shape, uv };
}

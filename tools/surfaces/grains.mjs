/**
 * Paints the close-up detail. Each painter gives three pictures:
 *   height  0..1 between the lowest and highest point
 *   shade   0.5 leaves the colour alone, 0 is black, 1 doubles it
 *   mask    what this stuff has of its own: straw, crazing lines, loose hairs
 */
import { hash, perlin, fbm, cells, clamp, step, mix } from './noise.mjs';
import { field, blur, cavity, grit, fibres, crackle } from './field.mjs';

/** Tone from height: hollows darker, high points paler. */
const relit = (height, radius, strength) => cavity(height, radius).map((c) => 0.5 + clamp(c * strength, -0.3, 0.22));

/** Mud and chopped straw, smoothed by hand while wet. */
function plaster() {
  const sand = grit(1.1, 3),
    silt = grit(4, 5),
    swell = grit(22, 6);
  const straw = fibres({ count: 520, length: 58, width: 1.9, seed: 11, bend: 0.7 });
  const chaff = fibres({ count: 3000, length: 15, width: 1.15, seed: 12, bend: 0.5 });
  // where a straw has weathered out it leaves its print
  const prints = fibres({ count: 340, length: 50, width: 2.2, seed: 13, bend: 0.6 });
  const crack = crackle(cells, { n: 13, reach: 4, seed: 8, warp: 0.028, broken: 0.12 });
  const pit = field((u, v, i) => {
    const c = cells(u + silt[i] * 0.003, v + sand[i] * 0.0015, 40, 40, 21);
    return step(0.05 + 0.5 * (c.id - 0.86), 0.02, c.d1) * step(0.86, 0.9, c.id);
  });
  const height = field((u, v, i) =>
    clamp(
      0.44 +
        swell[i] * 0.045 +
        silt[i] * 0.028 +
        sand[i] * 0.03 +
        straw.rise[i] * 0.36 +
        chaff.rise[i] * 0.16 -
        prints.rise[i] * 0.26 -
        pit[i] * 0.3 -
        step(0.55, 0.95, crack[i]) * 0.28,
    ),
  );
  const lit = relit(height, 5, 1.5);
  const shade = field((u, v, i) => clamp(lit[i] + silt[i] * 0.018 + sand[i] * 0.017 - step(0.5, 0.95, crack[i]) * 0.13));
  const mask = field((u, v, i) =>
    Math.max(step(0.1, 0.45, straw.rise[i]) * straw.tone[i], step(0.15, 0.6, chaff.rise[i]) * chaff.tone[i] * 0.7),
  );
  return { height, shade, mask };
}

/** Crumbling earth: unfired brick, trodden ground, dung cakes. */
function earth() {
  const sand = grit(1, 31),
    silt = grit(3, 32),
    lump = grit(9, 33),
    swell = grit(30, 34);
  const straw = fibres({ count: 260, length: 40, width: 1.9, seed: 35, bend: 1.2 });
  const stone = field((u, v, i) => {
    const c = cells(u + silt[i] * 0.002, v + sand[i] * 0.0012, 26, 26, 36),
      r = 0.06 + 0.42 * hash(Math.round(c.id * 9999), 2, 5) ** 3;
    return c.id > 0.6 ? Math.sqrt(clamp(1 - (c.d1 / r) ** 2)) : 0;
  });
  const height = field((u, v, i) =>
    clamp(0.42 + swell[i] * 0.05 + lump[i] * 0.07 + silt[i] * 0.045 + sand[i] * 0.03 + stone[i] * 0.22 + straw.rise[i] * 0.12),
  );
  const lit = relit(height, 7, 1.2);
  const shade = field((u, v, i) => clamp(lit[i] + sand[i] * 0.022 + (stone[i] > 0.1 ? 0.05 : 0)));
  return { height, shade, mask: straw.rise.map((h, i) => step(0.1, 0.5, h) * straw.tone[i]) };
}

/** Planed, then weathered. The grain runs along u. */
function wood() {
  const pore = fibres({ count: 5200, length: 60, width: 1, seed: 41, angle: 0, spread: 0.05, bend: 0.05 });
  const hair = grit(26, 42, 0.6),
    soft = grit(60, 43, 2.6),
    check = grit(70, 44, 1.4);
  const bow = field((u, v) => fbm(u, v, 1, 2, 2, 45));
  const ring = field((u, v, i) => {
    const t = (v * 26 + bow[i] * 3.6) % 1,
      k = t < 0 ? t + 1 : t;
    return step(0, 0.75, k) * step(1, 0.86, k); // slow summer growth ends in a hard dark line
  });
  const split = check.map((c) => step(1.9, 2.8, c));
  const height = field((u, v, i) => clamp(0.52 + ring[i] * 0.16 + hair[i] * 0.06 + soft[i] * 0.05 - pore.rise[i] * 0.2 - split[i] * 0.55));
  const lit = relit(height, 4, 0.9);
  const shade = field((u, v, i) => clamp(lit[i] + 0.03 - ring[i] * 0.085 + soft[i] * 0.022 + hair[i] * 0.02 - split[i] * 0.2));
  return { height, shade, mask: split };
}

/** Soft folds and small creases that a cloth keeps after it has been packed. */
function crease() {
  const wide = grit(46, 51),
    warpA = grit(30, 52),
    warpB = grit(30, 53),
    fuzz = grit(1, 54);
  const fold = field((u, v, i) => {
    const a = perlin(u + warpA[i] * 0.02, v + warpB[i] * 0.02, 5, 7, 55),
      b = perlin(u + warpB[i] * 0.025, v, 11, 8, 56);
    return (1 - Math.sqrt(a * a * 4 + 0.02)) * 0.5 + (1 - Math.sqrt(b * b * 4 + 0.02)) * 0.3;
  });
  const height = blur(
    field((u, v, i) => clamp(0.35 + fold[i] * 0.45 + wide[i] * 0.09)),
    2.5,
  );
  const lit = relit(height, 16, 1.1);
  return { height, shade: lit.map((x, i) => clamp(x + fuzz[i] * 0.012)), mask: fuzz.map((x) => clamp(x * 0.2 + 0.5)) };
}

/** Fine warp threads along v with thick places, crossed by a close weft. */
function silk() {
  const slub = grit(0.8, 61, 46),
    sheen = grit(3, 62, 120),
    wave = grit(40, 63);
  const height = field((u, v, i) => {
    const rib = Math.sin(v * 170 * Math.PI * 2 + wave[i] * 0.6) * 0.5 + 0.5,
      warp = Math.sin(u * 256 * Math.PI) ** 2;
    return clamp(0.2 + rib * 0.42 + warp * 0.14 + slub[i] * 0.07);
  });
  const shade = field((u, v, i) => clamp(0.44 + (height[i] - 0.45) * 0.28 + slub[i] * 0.024 + sheen[i] * 0.02));
  return { height, shade, mask: sheen.map((x) => clamp(x * 0.25 + 0.5)) };
}

/** Pile and felt: tufts leaning one way, with loose hairs. */
function wool() {
  const lean = grit(20, 71),
    hairs = fibres({ count: 9000, length: 42, width: 1.2, seed: 72, bend: 5 }),
    fuzz = grit(1.2, 73);
  const tuft = field((u, v, i) => {
    const c = cells(u + lean[i] * 0.004, v + lean[i] * 0.006, 62, 62, 74, 0.8);
    return Math.sqrt(clamp(1 - c.d1 * 1.25)) * (0.75 + 0.25 * c.id);
  });
  const height = field((u, v, i) => clamp(0.16 + tuft[i] * 0.42 + hairs.rise[i] * 0.3 + fuzz[i] * 0.03));
  const lit = relit(height, 6, 0.8);
  return { height, shade: lit.map((x, i) => clamp(x + fuzz[i] * 0.012 + lean[i] * 0.014)), mask: hairs.rise };
}

/** Sheet metal scoured with sand for years: bright, with fine scratches. Only pits and deep scratches stay dark. */
function metal() {
  const fine = fibres({ count: 1500, length: 210, width: 0.8, seed: 81, bend: 0.5 });
  const arcs = fibres({ count: 130, length: 420, width: 1.1, seed: 82, bend: 2 });
  const spot = grit(7, 84),
    speck = grit(1.4, 85);
  const pit = field((u, v, i) => step(2.4, 3.3, speck[i] + spot[i] * 0.35));
  const height = field((u, v, i) => clamp(0.62 - fine.rise[i] * 0.12 - arcs.rise[i] * 0.3 - pit[i] * 0.3));
  const shade = field((u, v, i) => clamp(0.52 - pit[i] * 0.3 - arcs.rise[i] * 0.1 - fine.rise[i] * 0.02));
  return { height, shade, mask: field((u, v, i) => Math.max(pit[i], arcs.rise[i] * 0.5, fine.rise[i] * 0.2)) };
}

/** Fired clay, skin of fruit, leather. The mask holds the crazing of an old glaze. */
function ware() {
  const wide = grit(26, 91),
    mottle = grit(6, 92),
    grain = grit(1, 93);
  const hole = field((u, v) => {
    const c = cells(u, v, 64, 64, 94);
    return step(0.2, 0.08, c.d1) * step(0.965, 0.98, c.id);
  });
  const craze = crackle(cells, { n: 17, reach: 3, seed: 95, warp: 0.012, broken: -0.35 });
  const small = crackle(cells, { n: 38, reach: 2.6, seed: 96, warp: 0.006, broken: 0.05 });
  const height = field((u, v, i) => clamp(0.6 + wide[i] * 0.1 + mottle[i] * 0.045 + grain[i] * 0.028 - hole[i] * 0.4));
  const shade = field((u, v, i) => clamp(0.505 + mottle[i] * 0.016 + grain[i] * 0.012 + wide[i] * 0.01 - hole[i] * 0.16));
  return { height, shade, mask: field((u, v, i) => Math.max(step(0.35, 0.9, craze[i]), step(0.45, 0.95, small[i]) * 0.6)) };
}

/** Twisted plant fibre with stray hairs, running along v: rope, reed, sacking, cane. */
function fibre() {
  const strand = grit(1.1, 101, 60),
    fine = grit(0.6, 102, 24),
    wide = grit(16, 103);
  const hairs = fibres({ count: 1500, length: 60, width: 1, seed: 104, angle: Math.PI / 2, spread: 0.8, bend: 1.5 });
  const height = field((u, v, i) => clamp(0.45 + strand[i] * 0.12 + fine[i] * 0.06 + wide[i] * 0.04 + hairs.rise[i] * 0.2));
  const lit = relit(height, 4, 0.7);
  return { height, shade: lit.map((x, i) => clamp(x + strand[i] * 0.02 + mix(0, 0.05, hairs.rise[i]))), mask: hairs.rise };
}

export const PAINT_GRAIN = { plaster, earth, wood, crease, silk, wool, metal, ware, fibre };

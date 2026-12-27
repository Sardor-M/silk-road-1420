import { random } from '../../../../world/landscape/noise.js';
import { FOLD, HEARTH, LOOKOUT } from '../../sites.js';

const TAU = Math.PI * 2;

/** Masonry without mortar, as lists of single stones for blocks.js. */

/** Stones laid by travellers beside the road: each ring a little smaller and higher than the last. */
export function layCairn({ x, z }, heightAt) {
  const r = random(12),
    out = [],
    ground = heightAt(x, z);
  for (let ring = 0, y = 0.08; ring < 7; ring++) {
    const wide = 0.62 * (1 - ring / 7.6),
      n = Math.max(1, Math.round(wide * 11));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ring * 0.7 + r.range(-0.2, 0.2),
        d = n > 1 ? wide * r.range(0.82, 1) : 0;
      out.push({
        x: x + Math.cos(a) * d,
        y: ground + y,
        z: z + Math.sin(a) * d,
        size: r.range(0.15, 0.23),
        squash: r.range(0.42, 0.62),
        turn: r() * TAU,
        tilt: r.range(-0.14, 0.14),
        roll: r.range(-0.14, 0.14),
        shape: Math.floor(r() * 9),
        round: true,
      });
    }
    if (n > 3) out.push({ x, y: ground + y, z, size: wide * 0.8, squash: 0.3, turn: r() * TAU, shape: ring, round: true });
    y += 0.17 - ring * 0.008;
  }
  return out;
}

/** A ring of stones picked up near by, black on the inner side from many fires. */
export function layHearth(heightAt) {
  const r = random(21),
    { x, z } = HEARTH;
  return Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * TAU + r.range(-0.14, 0.14),
      d = r.range(0.33, 0.41),
      size = r.range(0.07, 0.13),
      at = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d };
    return {
      ...at,
      y: heightAt(at.x, at.z) + size * 0.25,
      size,
      squash: r.range(0.55, 0.8),
      turn: r() * TAU,
      tilt: r.range(-0.3, 0.3),
      shape: Math.floor(r() * 9),
      round: true,
    };
  });
}

/** The rim of the pool, open where the brook leaves it, and the slab the water runs over. */
export function layPool({ x, z, level, lip }) {
  const r = random(14),
    out = [];
  for (let i = 0; i < 13; i++) {
    const a = (-0.55 + i / 8) * Math.PI,
      d = 1.35 * r.range(0.94, 1.08);
    out.push({
      x: x + Math.cos(a) * d,
      y: level - 0.05,
      z: z - Math.sin(a) * d,
      size: r.range(0.24, 0.4),
      squash: r.range(0.45, 0.7),
      turn: r() * TAU,
      tilt: r.range(-0.1, 0.1),
      roll: r.range(-0.1, 0.1),
      shape: i,
      round: true,
    });
  }
  out.push(
    { x: lip.x + 0.55, y: lip.y - 0.12, z: lip.z, size: 0.62, squash: 0.3, turn: 0.5, roll: 0.1, shape: 5, round: true },
    { x: lip.x + 0.5, y: lip.y - 0.55, z: lip.z + 0.35, size: 0.55, squash: 0.65, turn: 1.2, shape: 4 },
    { x: lip.x + 0.55, y: lip.y - 0.55, z: lip.z - 0.45, size: 0.5, squash: 0.7, turn: 2.2, shape: 6 },
  );
  return out;
}

/** A pen for sheep, open toward the brook. */
export function layFold(heightAt) {
  const r = random(31),
    out = [],
    GAP = 0.55;
  for (let row = 0; row < 5; row++) {
    const size = 0.27 - row * 0.022,
      count = Math.round((TAU * FOLD.r) / (size * 1.55));
    for (let i = 0; i < count; i++) {
      const a = ((i + (row % 2) / 2) / count) * TAU;
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < GAP / 2 || (row > 2 && r() < 0.16 * (row - 2))) continue;
      const d = FOLD.r + r.range(-0.07, 0.07),
        x = FOLD.x + Math.cos(a) * d,
        z = FOLD.z + Math.sin(a) * d;
      out.push({
        x,
        z,
        y: heightAt(x, z) + 0.1 + row * 0.2,
        size: size * r.range(0.85, 1.15),
        squash: r.range(0.45, 0.62),
        turn: r() * TAU,
        tilt: r.range(-0.1, 0.1),
        roll: r.range(-0.1, 0.1),
        shape: Math.floor(r() * 9),
        round: r() < 0.45,
      });
    }
  }
  return out;
}

/** The solid ring of the pen, as short walls. */
export function foldColliders() {
  return Array.from({ length: 13 }, (_, i) => 0.38 + (i * 5.52) / 12).map((a) => ({
    type: 'circle',
    x: FOLD.x + Math.cos(a) * FOLD.r,
    z: FOLD.z + Math.sin(a) * FOLD.r,
    r: 0.9,
  }));
}

/** The ledge of the lookout: a paved floor on a dry wall, a low parapet, and a stair of single slabs. */
export function layLookout(heightAt) {
  const r = random(9),
    out = [],
    { x, y, z, wide, deep, foot, steps } = LOOKOUT;
  const put = (px, py, pz, size, squash, more) =>
    out.push({
      x: px,
      y: py,
      z: pz,
      size,
      squash,
      turn: r.range(-0.25, 0.25),
      tilt: r.range(-0.03, 0.03),
      roll: r.range(-0.03, 0.03),
      shape: Math.floor(r() * 9),
      ...more,
    });
  const wall = (px, pz, top) => {
    for (let h = top - 0.17; h > heightAt(px, pz) - 0.25; h -= 0.3)
      put(px + r.range(-0.06, 0.06), h, pz + r.range(-0.06, 0.06), 0.36, 0.48);
  };
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const px = x + (i * wide) / 5,
        pz = z + (j * deep) / 5;
      put(px, y - 0.1, pz, 0.46, 0.22);
      if (i === 2 || Math.abs(j) === 2) wall(px, pz, y - 0.1);
    }
  }
  // the parapet stands on the two sides where the slope falls away
  for (let i = 0; i < 16; i++) {
    const along = i / 15,
      px = i < 9 ? x + wide / 2 : x + wide / 2 - ((i - 8) / 7) * wide,
      pz = i < 9 ? z + deep / 2 - 1.1 - along * (deep - 1.1) * 1.75 : z - deep / 2;
    put(px, y + 0.09, pz, 0.24, 0.55, { turn: r() * TAU });
    if (i % 2) put(px, y + 0.3, pz, 0.2, 0.55, { turn: r() * TAU });
  }
  const top = { x: x + wide / 2 - 0.1, z: z + deep / 2 - 0.5 },
    low = heightAt(foot.x, foot.z);
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.6) / steps,
      px = foot.x + (top.x - foot.x) * t,
      pz = foot.z + (top.z - foot.z) * t,
      high = low + ((y - low) * (i + 1)) / (steps + 0.4);
    const turn = Math.atan2(top.x - foot.x, top.z - foot.z);
    for (const side of [-0.3, 0.3])
      put(px + Math.cos(turn) * side, high - 0.1, pz - Math.sin(turn) * side, 0.42, 0.24, { turn: turn + r.range(-0.12, 0.12) });
    wall(px, pz, high - 0.12);
  }
  return out;
}

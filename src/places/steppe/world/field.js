import { abs, mix, smoothstep, texture, vec2, vec3, vec4 } from 'three/tsl';
import { lerp, smoothstep as step } from '../../../world/landscape/noise.js';

/**
 * What grows where. The ground is coloured by it and the plants stand by it, so far grass and near grass agree.
 * The shader and the script read the same noise picture: `cover` and `feather` are nodes, `createField` the same in numbers.
 */
const READS = {
  wide: turned(190, 0.1, 0.6, 0.41),
  middle: turned(47, 0.4, 0.2, 1.13),
  close: turned(11, 0.7, 0.9, 2.3),
  drift: turned(168, 0.32, 0.11, 0.87),
  ragged: turned(29, 0.2, 0.7, 1.9),
};
/** Each reading lies at its own angle, so that from the air no two repeats line up into a grid. */
function turned(size, x, z, angle) {
  return { x, z, cos: Math.cos(angle) / size, sin: Math.sin(angle) / size };
}
const reader = (drift, p, level) => (name) => {
  const { x, z, cos, sin } = READS[name],
    t = texture(drift, vec2(p.x.mul(cos).sub(p.y.mul(sin)).add(x), p.x.mul(sin).add(p.y.mul(cos)).add(z)));
  return level === null ? t : t.level(level);
};

/**
 * p: world x and z. m: the land's map there. away: metres to the eye, for the ground alone.
 * Returns thickness, wormwood (1) or grass (0), and two loose noises.
 */
export function cover(drift, p, m, level = null, away = null) {
  const read = reader(drift, p, level),
    // small patches melt into one another long before their pattern could be seen to repeat
    melt = (t, from, to) => (away === null ? t : mix(vec4(0.5), t, smoothstep(to, from, away))),
    wide = read('wide'),
    middle = melt(read('middle'), 500, 2200),
    close = melt(read('close'), 120, 600);
  const uneven = middle.r.sub(0.5).mul(1.1).add(close.g.sub(0.5).mul(0.7)).add(wide.g.sub(0.5).mul(0.6));
  const track = smoothstep(1.5, 5.2, abs(m.y).add(uneven.mul(3)));
  const shore = smoothstep(0.62, 0.1, m.z.add(uneven.mul(0.7)));
  const yard = smoothstep(0.85, 0.15, m.w.add(uneven.mul(0.4)));
  const thick = smoothstep(-0.52, 0.3, uneven.add(0.1))
    .mul(mix(0.12, 1, track))
    .mul(shore)
    .mul(yard)
    .mul(feather(drift, p, m, level).mul(0.72).oneMinus());
  const worm = smoothstep(0.44, 0.6, wide.b.mul(0.65).add(middle.b.mul(0.35)).add(m.z.mul(0.2)));
  return vec4(thick, worm, uneven, close.r);
}

/** Drifts of feather grass, 0..1: broad and many in the first two hundred metres, a few beyond the salt. */
export function feather(drift, p, m, level = null) {
  const read = reader(drift, p, level),
    ragged = read('ragged').g,
    first = smoothstep(-250, -120, p.y);
  const drifts = smoothstep(0.5, 0.7, read('drift').r.mul(0.74).add(ragged.mul(0.26)).add(first.mul(0.11)));
  return drifts
    .mul(smoothstep(2.6, 6.5, abs(m.y).add(ragged.mul(3))))
    .mul(smoothstep(0.3, 0.02, m.z))
    .mul(smoothstep(0.4, 0.05, m.w));
}
export const FEATHER = vec3(0.5, 0.375, 0.215);

/** The colour of a field of dry plants seen from far away. */
export const fieldColor = (worm, loose) => mix(vec3(0.4, 0.3, 0.155), vec3(0.265, 0.25, 0.155), worm).mul(loose.sub(0.5).mul(0.55).add(1));

/** The same field for the script. mapAt(x, z) gives { side, salt, yard }. */
export function createField(drift, mapAt) {
  const { width, height } = drift.image,
    canvas = new OffscreenCanvas(width, height),
    g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(drift.image, 0, 0);
  const { data } = g.getImageData(0, 0, width, height);
  const wrap = (i, n) => ((i % n) + n) % n;

  function read(name, channel, x, z) {
    const { x: dx, z: dz, cos, sin } = READS[name],
      u = (x * cos - z * sin + dx) * width - 0.5,
      v = (x * sin + z * cos + dz) * height - 0.5;
    const i = Math.floor(u),
      j = Math.floor(v),
      at = (a, b) => data[(wrap(b, height) * width + wrap(a, width)) * 4 + channel] / 255;
    return lerp(lerp(at(i, j), at(i + 1, j), u - i), lerp(at(i, j + 1), at(i + 1, j + 1), u - i), v - j);
  }

  return (x, z) => {
    const { side, salt, yard } = mapAt(x, z),
      off = Math.abs(side);
    const uneven = (read('middle', 0, x, z) - 0.5) * 1.1 + (read('close', 1, x, z) - 0.5) * 0.7 + (read('wide', 1, x, z) - 0.5) * 0.6;
    const ragged = read('ragged', 1, x, z),
      first = step(-250, -120, z);
    const plumes =
      step(0.5, 0.7, read('drift', 0, x, z) * 0.74 + ragged * 0.26 + first * 0.11) *
      step(2.6, 6.5, off + ragged * 3) *
      (1 - step(0.02, 0.3, salt)) *
      (1 - step(0.05, 0.4, yard));
    const thick =
      step(-0.52, 0.3, uneven + 0.1) *
      lerp(0.12, 1, step(1.5, 5.2, off + uneven * 3)) *
      (1 - step(0.1, 0.62, salt + uneven * 0.7)) *
      (1 - step(0.15, 0.85, yard + uneven * 0.4)) *
      (1 - plumes * 0.72);
    const worm = step(0.44, 0.6, read('wide', 2, x, z) * 0.65 + read('middle', 2, x, z) * 0.35 + salt * 0.2);
    return { thick, worm, plumes, uneven, side, salt, yard };
  };
}

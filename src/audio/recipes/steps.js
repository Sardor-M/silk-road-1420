import { TAU, add, buffer, each, fade, hump, normal, puff, random, ring, svf } from '../dsp.js';

/** A camel's foot is a wide soft pad: a dull thud, then sand moving, or a slap on brick. */
function pad(seed, brick) {
  const r = random(seed),
    a = svf(),
    b = svf(),
    f = r.range(52, 66),
    press = r.range(0.05, 0.08),
    slide = r.range(0.14, 0.24);
  return fade(
    normal(
      each(buffer(0.42), (t) => {
        const sway = 0.9 * (1 - Math.exp(-t * 30));
        const thud = Math.sin(TAU * (f * t + sway)) * Math.exp(-t * (brick ? 30 : 19)) * Math.min(1, t / 0.006);
        const n = r.noise(),
          skin = a.run(n, brick ? 620 : 380, 0.8).low * Math.exp(-t * (brick ? 48 : 26)) * Math.min(1, t / 0.004);
        const grit = b.run(n * (r() < 0.35 ? 1 : 0.25), brick ? 1500 : 2300, 0.7).band * hump((t - press) / slide, 0.25);
        return thud * 0.8 + skin * (brick ? 1.0 : 0.5) + grit * (brick ? 0.07 : 0.2);
      }),
      0.6,
    ),
    0.004,
  );
}
export const padSoft = (seed) => pad(seed, false);
export const padHard = (seed) => pad(seed, true);

/**
 * A soft leather sole: the heel, then the ball of the foot, then what the ground does with them.
 *   thud    frequency and level of the weight coming down
 *   skin    frequency and level of leather on the surface
 *   grains  how many small stones move, between which frequencies, and how loudly
 *   brush   the drag of the sole
 *   hollow  resonances of a floor that is not solid
 */
const SOLES = {
  earth: { thud: [92, 0.7], skin: [420, 0.55], grains: [16, 1100, 2600, 0.1], brush: [900, 0.1] },
  gravel: { thud: [98, 0.32], skin: [700, 0.3], grains: [90, 1300, 4200, 0.75], brush: [1900, 0.08] },
  sand: { thud: [74, 0.55], skin: [300, 0.35], grains: [70, 1900, 4600, 0.05], brush: [2300, 0.26] },
  brick: { thud: [128, 0.45], skin: [1150, 0.75], grains: [7, 1800, 3400, 0.1], brush: [2100, 0.07] },
  wood: {
    thud: [104, 0.6],
    skin: [780, 0.5],
    grains: [3, 1500, 2600, 0.05],
    brush: [1500, 0.05],
    hollow: [
      [164, 0.55, 0.16],
      [318, 0.32, 0.09],
      [540, 0.12, 0.05],
    ],
  },
  carpet: { thud: [80, 0.8], skin: [240, 0.35], grains: [0, 1, 1, 0], brush: [620, 0.12] },
};

function sole(seed, { thud, skin, grains, brush, hollow }) {
  const r = random(seed),
    out = buffer(0.5),
    toe = r.range(0.085, 0.125),
    drag = svf();
  for (const [at, weight] of [
    [0.004, 1],
    [toe, 0.55],
  ]) {
    const f = thud[0] * r.range(0.93, 1.07);
    add(
      out,
      at,
      0.16,
      (t) => Math.sin(TAU * f * t * (1 + 0.35 * Math.exp(-t * 60))) * Math.exp(-t * 38) * Math.min(1, t / 0.004) * thud[1] * weight,
    );
    puff(out, r, at, { freq: skin[0] * r.range(0.85, 1.15), q: 0.6, level: skin[1] * weight, fall: 0.011, kind: 'low', attack: 0.002 });
    if (hollow)
      ring(
        out,
        at,
        hollow.map(([h, level, decay]) => [h * r.range(0.96, 1.04), level * weight, decay]),
        0.003,
      );
  }
  for (let i = 0; i < grains[0]; i++) {
    const at = r() < 0.6 ? r.range(0.005, 0.1) : toe + r() ** 1.6 * 0.18;
    puff(out, r, at, { freq: r.range(grains[1], grains[2]), q: 2.2, level: grains[3] * r() ** 1.5, fall: r.range(0.0012, 0.004) });
  }
  add(out, 0.02, 0.24, (_, k) => drag.run(r.noise(), brush[0], 0.7).band * hump(k, 0.4) * brush[1]);
  return fade(normal(out, 0.5), 0.002, 0.05);
}
/** One recipe for each surface: earth(seed), gravel(seed), … */
export const SHOES = Object.fromEntries(Object.entries(SOLES).map(([name, floor]) => [name, (seed) => sole(seed, floor)]));

/** Folds of a long robe that swing against the legs. */
export function robe(seed) {
  const r = random(seed),
    a = svf(),
    b = svf(),
    s = r.range(0.3, 0.44);
  return fade(
    normal(
      each(buffer(s), (t) => {
        const k = t / s,
          v = r.noise() * (r() < 0.5 ? 1 : 0.4);
        return a.run(v, 700 + 700 * hump(k, 0.35), 0.6).band * hump(k, 0.35) + b.run(v, 2400, 0.7).band * hump(k, 0.3) * 0.12;
      }),
      0.4,
    ),
    0.01,
    0.04,
  );
}

/** Your own breath: in through the nose or out through the mouth. */
function breath(seed, out) {
  const r = random(seed),
    s = out ? r.range(1.2, 1.5) : r.range(0.9, 1.15),
    a = svf(),
    b = svf();
  return fade(
    normal(
      each(buffer(s), (t) => {
        const k = t / s,
          v = r.noise();
        const throat = a.run(v, out ? 520 - 140 * k : 900 + 250 * k, 1.1).band,
          air = b.run(v, out ? 1300 : 1800, 0.7).band;
        return (throat + air * 0.16) * hump(k, out ? 0.22 : 0.55);
      }),
      0.35,
    ),
    0.04,
    0.08,
  );
}
export const breathIn = (seed) => breath(seed, false);
export const breathOut = (seed) => breath(seed, true);

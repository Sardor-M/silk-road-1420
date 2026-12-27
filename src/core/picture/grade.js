import { Fn, dot, float, fract, log2, mat3, max, min, mix, screenCoordinate, sin, smoothstep, step, time, vec2, vec3 } from 'three/tsl';

const REC709 = vec3(0.2126, 0.7152, 0.0722);

const TO_REC2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.088), vec3(0.0433, 0.0113, 0.8956));
const FROM_REC2020 = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
const INSET = mat3(vec3(0.856627, 0.137319, 0.111898), vec3(0.095121, 0.761242, 0.076799), vec3(0.048252, 0.101439, 0.811302));
const OUTSET = mat3(vec3(1.127101, -0.14133, -0.14133), vec3(-0.110607, 1.157824, -0.110607), vec3(-0.016494, -0.016494, 1.251936));
const LOWEST = -12.47393,
  HIGHEST = 4.026069;

/** The sixth-degree fit of the AgX contrast curve by Benjamin Wrensch. */
const curve = (x) => {
  const x2 = x.mul(x).toVar(),
    x4 = x2.mul(x2).toVar();
  return x4
    .mul(x2)
    .mul(15.5)
    .sub(x4.mul(x).mul(40.14))
    .add(x4.mul(31.96))
    .sub(x2.mul(x).mul(6.868))
    .add(x2.mul(0.4298))
    .add(x.mul(0.1191))
    .sub(0.00232);
};

/**
 * AgX with a look. Plain AgX keeps every highlight but looks grey; the look is applied between its two matrices, where
 * more contrast and colour do not twist the hue. Shadows lean a little to blue and lights to gold, as in daylight.
 */
export const develop = Fn(
  ([light]) => {
    const c = INSET.mul(TO_REC2020.mul(light)).max(1e-10).toVar();
    c.assign(
      curve(
        log2(c)
          .sub(LOWEST)
          .div(HIGHEST - LOWEST)
          .clamp(0, 1),
      ),
    );

    const l = dot(c, REC709).toVar();
    c.mulAssign(mix(vec3(0.985, 1.0, 1.03), vec3(1.01, 1.0, 0.985), smoothstep(0.15, 0.75, l)));
    c.assign(c.max(0).pow(1.16).mul(1.075));
    const grey = dot(c, REC709);
    c.assign(max(grey.add(c.sub(grey).mul(1.18)), 0));

    c.assign(FROM_REC2020.mul(OUTSET.mul(c).max(0).pow(2.2)).clamp(0, 1));
    return mix(
      c.mul(12.92),
      c
        .pow(1 / 2.4)
        .mul(1.055)
        .sub(0.055),
      step(vec3(0.0031308), c),
    );
  },
  { light: 'vec3', return: 'vec3' },
);

/**
 * Contrast-adaptive sharpening (RCAS from AMD FidelityFX): strong on soft detail, nothing where the contrast is already
 * high, so edges get no halo. `read(offset)` returns the picture around the pixel.
 */
export const sharpen = (read, amount) =>
  Fn(() => {
    const tone = (c) => c.div(max(c.r, c.g, c.b).add(1));
    const e = tone(read(0, 0)).toVar();
    const ring = [
      [0, -1],
      [-1, 0],
      [1, 0],
      [0, 1],
    ].map(([x, y]) => tone(read(x, y)).toVar());
    const least = ring.reduce((a, b) => min(a, b)),
      most = ring.reduce((a, b) => max(a, b));
    const sum = ring.reduce((a, b) => a.add(b));
    const down = least.div(most.mul(4).max(1e-4)).negate();
    const up = most.oneMinus().div(least.mul(4).sub(4).min(-1e-4));
    const limit = max(down, up),
      lobe = max(float(-0.1875), max(limit.r, limit.g, limit.b).min(0)).mul(amount);
    const c = sum.mul(lobe).add(e).div(lobe.mul(4).add(1)).max(0);
    return c.div(max(c.r, c.g, c.b).oneMinus().max(0.002));
  })();

/** Film grain, finer than the picture. It also hides the steps an 8-bit sky would show. */
export const grain = (amount) => {
  const at = screenCoordinate.xy.add(vec2(fract(time.mul(7.3)).mul(311), fract(time.mul(9.1)).mul(173)));
  return fract(sin(dot(at, vec2(12.9898, 78.233))).mul(43758.5453))
    .sub(0.5)
    .mul(amount);
};

export const vignette = (at) =>
  smoothstep(0.95, 0.35, at.sub(0.5).mul(vec2(1, 0.85)).length())
    .mul(0.16)
    .add(0.84);

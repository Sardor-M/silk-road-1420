import {
  Fn,
  If,
  attribute,
  cameraPosition,
  dot,
  float,
  fract,
  fwidth,
  max,
  min,
  mix,
  positionWorld,
  sin,
  smoothstep,
  texture,
  vec2,
  vec3,
} from 'three/tsl';
import { CARVING } from '../sites.js';
import { Skin } from './stone.js';
import { bend } from './tiling.js';

/** Metres between the lines snapped with a red cord. */
const LINE = 0.24;
/**
 * One word, al-mulk, right to left, as [x0, y0, x1, y1] in metres. Only its first two strokes have been cut, the rest is
 * drawn with charcoal.
 */
const STROKES = [
  [2.26, 1.0, 2.28, 1.2],
  [2.1, 0.98, 2.12, 1.21],
  [2.1, 0.97, 1.96, 0.965],
  [1.96, 0.965, 1.93, 1.01],
  [1.93, 1.01, 1.89, 1.0],
  [1.89, 1.0, 1.91, 0.965],
  [1.91, 0.965, 1.74, 0.965],
  [1.74, 0.97, 1.76, 1.21],
  [1.74, 0.965, 1.56, 0.965],
  [1.56, 0.965, 1.58, 1.21],
  [1.56, 0.965, 1.3, 0.96],
  [1.3, 0.96, 1.27, 1.02],
  [1.46, 1.12, 1.41, 1.075],
  [1.41, 1.075, 1.44, 1.045],
];
const HALF = 0.017;

const toStroke = (p, [x0, y0, x1, y1]) => {
  const along = vec2(x1 - x0, y1 - y0),
    from = p.sub(vec2(x0, y0));
  return from.sub(along.mul(dot(from, along).div(along.dot(along)).clamp(0, 1))).length();
};
const nearest = (p, strokes) => strokes.map((stroke) => toStroke(p, stroke)).reduce((a, b) => min(a, b));

/** Turns raw rock into a face that is being smoothed: strokes of the toothed chisel, ruled lines, letters in outline. */
export function dress(skin, blots, n) {
  const at = attribute('panel', 'vec2'),
    made = attribute('made', 'float');
  const { sin: s, cos: c } = Math,
    side = vec3(c(CARVING.heading), 0, -s(CARVING.heading));

  return Fn(() => {
    const away = positionWorld.sub(cameraPosition).length().toVar(),
      noise = texture(blots, at.div(1.9)).toVar();
    const ragged = made.add(noise.b.sub(0.5).mul(0.9)).add(noise.r.sub(0.5).mul(0.5));
    const work = smoothstep(0.3, 0.62, ragged).toVar(),
      fine = smoothstep(0.75, 1.05, ragged.add(at.x.mul(0.12))).toVar();
    const fresh = vec3(0.45, 0.365, 0.255)
        .mul(noise.b.mul(0.6).add(0.68))
        .mul(mix(vec3(1), vec3(1.12, 0.96, 0.8), noise.g))
        .toVar(),
      slope = vec2(0).toVar();

    // the chisel goes over the stone in short slanting passes, one patch after another
    If(away.lessThan(9), () => {
      const near = smoothstep(9, 3, away),
        step = mix(float(0.034), 0.017, fine),
        patch = at.div(vec2(0.21, 0.17)).add(noise.rb.mul(1.4)),
        odd = fract(patch.x.floor().add(patch.y.floor()).mul(0.5)).mul(2);
      const lean = mix(vec2(0.86, 0.5), vec2(0.64, 0.77), odd),
        across = at.dot(lean),
        wave = across
          .mul(Math.PI * 2)
          .div(step)
          .add(noise.b.mul(2.6));
      const grain = texture(blots, at.div(0.31)).b;
      fresh.mulAssign(sin(wave).mul(near).mul(grain).mul(0.34).add(grain.mul(0.55)).add(0.72));
      slope.assign(
        lean
          .mul(sin(wave.add(1.4)))
          .mul(near)
          .mul(grain)
          .mul(mix(float(2.4), 1.1, fine)),
      );
    });
    const thin = max(fwidth(at.y), 0.0016).toVar(),
      line = fract(at.y.div(LINE).add(0.5)).sub(0.5).mul(LINE).abs();
    const cord = smoothstep(thin.mul(1.6), thin.mul(0.4), line)
      .mul(smoothstep(0.3, 0.6, noise.g))
      .mul(fine)
      .mul(0.0016)
      .div(thin)
      .min(0.8);
    fresh.assign(mix(fresh, vec3(0.3, 0.06, 0.032), cord));
    If(away.lessThan(14), () => {
      const cut = nearest(at, STROKES.slice(0, 2)),
        drawn = nearest(at, STROKES.slice(2));
      const edge = smoothstep(thin.mul(1.5).add(0.001), thin.mul(0.3), drawn.sub(HALF).abs()),
        groove = smoothstep(HALF + 0.004, HALF - 0.006, cut);
      fresh.assign(mix(fresh, vec3(0.045, 0.036, 0.03), edge.mul(0.75)));
      fresh.mulAssign(groove.mul(-0.6).add(1));
    });
    return Skin({
      color: mix(skin.get('color'), fresh, work),
      normal: mix(skin.get('normal'), bend(n, side.mul(slope.x).add(vec3(0, slope.y, 0))), work).normalize(),
      roughness: mix(skin.get('roughness'), float(0.92), work),
      hollow: mix(skin.get('hollow'), float(1), work),
    });
  })().toVar();
}

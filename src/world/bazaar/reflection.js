import { abs, max, min, mix, mx_noise_float, positionWorld, reflectVector, select, sign, sin, smoothstep, step, vec3 } from 'three/tsl';
import { BAY } from './plan.js';

/** The street as a mirror sees it: a long room with shop fronts on both sides and a gap of sky between the awnings. */
const FRONT = 3.6;
const COUNTER = 0.6;
const LINTEL = 2.75;
const ROOF = 6.4;
const GAP = 2.7;

/** 1 between a and b, with soft edges. */
const band = (x, a, b, soft) => smoothstep(a - soft, a + soft, x).mul(smoothstep(b + soft, b - soft, x));

/**
 * What polished things reflect in the street. A sky picture knows nothing of dark shops and bright awnings, and
 * metal is recognised by just that contrast, so the ray is followed to a simple model of the street.
 *
 * `centre` is the x of the street's middle line; leave it out where there is no such street and the model goes along
 * with the thing. `lamps` is the lamp light that arrives here; `sun` and `sky` are the bazaar's fill lights.
 */
export function reflectStreet({ centre, lamps, sun, sky }) {
  const p = positionWorld,
    r = reflectVector;
  const off = centre === undefined ? p.x.mul(0).add(1.9) : p.x.sub(centre),
    from = off.abs().toVar();
  const across = r.x.mul(sign(off)).lessThan(0),
    run = abs(r.x).max(0.03);

  const toWall = select(across, from.add(FRONT), from.sub(FRONT).negate().max(0.5)).div(run);
  const toLevel = select(r.y.greaterThan(0), p.y.sub(ROOF).negate(), p.y).max(0.05).div(abs(r.y).max(0.03));
  const way = min(toWall, toLevel),
    hit = p.add(r.mul(way)).toVar();
  const atWall = step(toWall, toLevel);

  // from inside a shop only the opening above its counter shows the street
  const door = p.y.add(r.y.mul(from.sub(FRONT).max(0).div(run)));
  const inside = smoothstep(FRONT - 0.15, FRONT + 0.15, from);
  const open = mix(1, band(door, COUNTER - 0.4, LINTEL, 0.12).mul(select(across, 1, 0)), inside).toVar();

  const patches = mx_noise_float(vec3(hit.xz.mul(0.9), 3)).toVar();
  const place = hit.z.div(BAY).fract();
  const post = band(place, 0.06, 0.94, 0.02).oneMinus();
  const shop = band(hit.y, COUNTER, LINTEL, 0.07).mul(post.oneMinus());
  const awning = band(hit.y, LINTEL - 0.35, LINTEL + 0.3, 0.05);
  const front = vec3(0.62, 0.45, 0.29)
    .mul(shop.mul(0.95).oneMinus())
    .mul(patches.mul(0.5).add(0.8))
    .add(awning.mul(vec3(0.7, 0.42, 0.2)));
  const aside = hit.x.sub(p.x).add(off).abs().toVar();
  const underCounter = smoothstep(FRONT - 0.2, FRONT - 2, aside)
    .mul(0.85)
    .add(0.15);
  const ground = vec3(0.5, 0.37, 0.25)
    .mul(smoothstep(-0.1, 0.35, patches).mul(1.3).add(0.35))
    .mul(underCounter);

  const cloth = smoothstep(-0.15, 0.1, sin(hit.z.mul(1.55)).add(patches.mul(0.6)));
  const gap = smoothstep(GAP, GAP - 0.4, aside);
  const overhead = mix(sky.mul(1.7).add(sun.mul(1.6)), sun.mul(vec3(0.75, 0.42, 0.2)), cloth)
    .mul(gap)
    .add(sun.mul(0.05));

  const day = sun.mul(0.85).add(sky.mul(0.25));
  const street = mix(select(r.y.greaterThan(0), overhead, ground.mul(day)), front.mul(day), atWall);
  const lamplit = lamps.mul(mix(1, 0.55, atWall)).mul(patches.mul(0.8).add(0.8));
  const room = mix(vec3(0.07, 0.045, 0.025), vec3(0.012, 0.007, 0.004), smoothstep(-0.7, 0.4, r.y.add(patches.mul(0.5)))).mul(day);
  return max(mix(room, street, open).add(lamplit.mul(mix(0.35, 0.8, open))), 0);
}

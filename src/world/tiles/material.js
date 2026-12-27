import * as THREE from 'three/webgpu';
import {
  abs,
  float,
  int,
  mix,
  normalMap,
  normalWorldGeometry,
  positionView,
  positionWorld,
  select,
  smoothstep,
  step,
  texture,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import { GRAINS, GRAIN_NAMES } from '../../surfaces/grains.js';

const DUST = [0.5, 0.38, 0.25]; // linear colour of the square's dust
const BODY = [0.47, 0.33, 0.21]; // fired clay below the glaze
const CHIPS = 1.7; // metres of tile covered by the picture of flaking

/**
 * What only shows at arm's length: pores in the brick, and on glaze a slight unevenness, a net of fine cracks and
 * chips along the edges. `soft` is the glaze mask smeared over a few centimetres, which falls off toward each edge;
 * `age` (-0.5..0.5) lets one part of the wall lose more than another.
 */
function closeUp({ grain, wear }, { stuff, metres, glaze, soft, age, near }) {
  const layerOf = (name) => GRAIN_NAMES.indexOf(name),
    glazed = glaze.greaterThan(0.5);
  const scale = select(glazed, float(1 / GRAINS.ware.size), float(1 / GRAINS[stuff].size));
  const at = stuff === 'wood' ? metres.yx : metres;
  const seen = texture(grain, at.mul(scale))
    .depth(int(select(glazed, float(layerOf('ware')), float(layerOf(stuff)))))
    .toVar();
  const lie = stuff === 'wood' ? seen.gr : seen.rg;

  const flake = texture(wear, metres.div(CHIPS)).r;
  const chipped = smoothstep(1.05, 1.11, flake.add(soft.oneMinus().mul(0.62)).add(age.mul(0.5)))
    .mul(glaze)
    .mul(smoothstep(16, 6, near))
    .toVar();
  const net = seen.a
    .mul(glaze)
    .mul(smoothstep(4, 1.2, near))
    .mul(chipped.oneMinus());
  return {
    slope: lie
      .mul(2)
      .sub(1)
      .mul(mix(0.55, 0.3, glaze)),
    tone: mix(seen.b.mul(2), float(1), glaze.mul(0.6)),
    chipped,
    net,
  };
}

/**
 * One tile surface. The baked maps carry the pattern; this adds what a repeat cannot hold: slow changes of
 * tone across the building, dust near the ground, and a calmer surface far away so that nothing glitters.
 * With `closeUps` from src/surfaces/textures.js it also adds the detail for eyes close to the wall.
 */
export function createTileMaterial(name, spec, { color, normal, orm, slow, closeUps }) {
  const { kind, w, h, dust = 1, macro = 1, cutout = false, bump = 1, grain = 'earth' } = spec;
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, name });

  const at = kind === 'panel' ? uv() : uv().div(vec2(w, h)),
    near = positionView.length();
  const base = texture(color, at),
    surface = texture(orm, at),
    glaze = surface.b;

  // walls are read along the wall and up it, floors from above, so the slow noise never stretches
  const p = positionWorld,
    floorness = step(0.7, abs(normalWorldGeometry.y));
  const wall = mix(vec2(p.x.add(p.z), p.y), p.xz, floorness);
  const wide = texture(slow, wall.div(23)),
    close = texture(slow, wall.div(vec2(6.1, 7.3)).add(0.37));
  const drift = wide.r.sub(0.5).mul(0.3).add(close.g.sub(0.5).mul(0.2)).mul(macro);
  const tone = drift.mul(mix(float(1), float(0.55), glaze)).add(1);
  const warm = mix(vec3(1.03, 1, 0.955), vec3(0.985, 1, 1.02), wide.g);

  // wind-blown dust: strongest at the foot of the wall, breaking up at knee height, and less on glaze
  const foot = smoothstep(2.6, 0.0, p.y.add(close.r.sub(0.5).mul(2.4)))
    .mul(0.34)
    .mul(dust)
    .mul(mix(float(1), float(0.6), glaze))
    .mul(floorness.oneMinus());
  const far = smoothstep(8, 70, near),
    strength = mix(float(bump), float(bump * 0.22), far);
  let paint = base.rgb.mul(tone).mul(mix(vec3(1), warm, macro));
  let relief = texture(normal, at)
    .xyz.mul(2)
    .sub(1)
    .mul(vec3(strength, strength, 1));
  let rough = surface.g.add(far.mul(glaze).mul(0.14));

  if (closeUps?.grain) {
    const detail = closeUp(closeUps, {
      stuff: grain,
      metres: at.mul(vec2(w, h)),
      glaze,
      soft: texture(orm, at).bias(3.5).b,
      age: close.r.sub(0.5),
      near,
    });
    paint = mix(paint.mul(detail.tone).mul(glaze.mul(0.1).add(1)), vec3(...BODY).mul(detail.tone), detail.chipped);
    paint = paint.mul(detail.net.mul(0.4).oneMinus());
    relief = relief.add(vec3(detail.slope, 0));
    rough = mix(rough.sub(glaze.mul(0.05)), float(0.95), detail.chipped).add(detail.net.mul(0.2));
  }
  m.colorNode = mix(paint, vec3(...DUST), foot);
  m.normalNode = normalMap(relief.normalize().mul(0.5).add(0.5));
  m.roughnessNode = rough.add(foot.mul(0.6)).clamp(0.08, 1);
  m.aoNode = mix(surface.r, float(1), far.mul(0.5));

  if (cutout) {
    m.opacityNode = base.a;
    m.alphaTest = 0.45;
    m.side = THREE.DoubleSide;
  }
  return m;
}

import {
  attribute,
  cameraViewMatrix,
  float,
  int,
  max,
  mix,
  mx_noise_float,
  normalWorldGeometry,
  parallaxDirection,
  positionView,
  positionWorld,
  select,
  sign,
  smoothstep,
  texture,
  TBNViewMatrix,
  uniformArray,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { GRAINS, GRAIN_NAMES } from './grains.js';

/** Metres covered by the picture of old mud walls. */
const WALL = 5;
/** How far the bricks lie behind the plaster, in metres. */
const COAT = 0.014;
/** Corners store their place on the face in steps of 1/4096 m; see `edges` in the kit's batch. */
export const EDGE_RANGE = 8;

/** Looks up a few numbers per layer. `read` turns the description of a layer into up to four of them. */
const table = (list, layer, read) => uniformArray(list.map((l) => new THREE.Vector4(...read(l)))).element(layer);

/**
 * Everything the eye finds on a surface at arm's length: grain, worn corners, and on mud walls the plaster that
 * falls off, cracks, repairs, rain, damp and salt.
 *
 * `layers`   from loadLayers: colour with height, slope, and the close-up textures
 * `list`     descriptions of the layers in the order of the array; see src/world/bazaar/layers.js
 * `layer`    index of the layer at this point; `under` the layer that shows where plaster is gone
 * `at`       texture coordinates in repeats of the layer
 * `gloss`    the roughness factor of the shape: below 0.5 the thing is glazed
 * `care`     0..1, how well a mud wall is looked after
 * `open`     0..1, how much sky the place sees: wood is bleached outside and dark with oil and smoke inside
 * `sun`      direction toward the sun
 * `place`    the point in the world that decides about stains and wear
 *
 * Returns { colour, slope, high, rough }: paint before dyeing, the slope of the relief, its height for the
 * roughness, and an amount to add to the roughness.
 */
export function weather({
  layers,
  list,
  layer,
  under,
  at,
  gloss = float(1),
  care = float(0),
  open = float(1),
  sun,
  place = positionWorld,
  fine = true,
}) {
  const near = positionView.length(),
    slot = uniformArray(layers.slots, 'int').element(layer),
    below = layers.slots[under];
  const grainOf = table(list, layer, ({ grain, size, span }) => [
    size ?? span ?? 1,
    GRAIN_NAMES.indexOf(grain[0]),
    1 / GRAINS[grain[0]].size,
    grain[1],
  ]).toVar();
  const look = table(list, layer, ({ grain, along, edge = 0, deep = 0 }) => [grain[2], along === 'v' ? 1 : 0, edge, deep]).toVar();
  const kind = table(list, layer, ({ mud: m = 0, grain }) => [m, grain[0] === 'wood' ? 1 : 0, 0, 0]).toVar();
  const mud = kind.x,
    metres = at.mul(grainOf.x).toVar();

  // a look along the wall slides the deep parts behind the high ones
  const eye = parallaxDirection.xy
    .div(parallaxDirection.z.max(0.3))
    .mul(smoothstep(7, 2.5, near))
    .toVar();
  let seen = at;
  if (fine) {
    const sunk = texture(layers.colour, at).depth(slot).a.oneMinus().mul(look.w).div(grainOf.x);
    seen = at.sub(eye.mul(sunk)).toVar();
  }
  const paint = texture(layers.colour, seen).depth(slot).toVar();
  const tilt = texture(layers.slope, seen).depth(slot).rg.mul(2).sub(1).toVar();
  const steep = (n) => n.div(n.dot(n).oneMinus().max(0.05).sqrt());

  const turned = look.y.greaterThan(0.5);
  const close = texture(layers.grain, select(turned, metres.yx, metres).mul(grainOf.z))
    .depth(int(grainOf.y.add(0.5)))
    .toVar();
  const lie = close.rg.mul(2).sub(1).mul(grainOf.w);
  const lying = select(turned, lie.yx, lie).toVar();
  const tone = mix(float(1), close.b.mul(2), look.x).toVar();
  const straw = close.a.mul(mud);

  // how old this part of the town looks: slow changes over the world, so that no wall repeats another
  const p = place,
    age = mx_noise_float(p.mul(0.33)).toVar(),
    local = mx_noise_float(p.mul(1.7)).toVar();
  const upright = normalWorldGeometry.y.abs().oneMinus().toVar();

  // rounded and worn corners
  const rim = attribute('rim', 'vec4').mul(EDGE_RANGE);
  const reach = look.z.mul(local.mul(0.5).add(1)).max(0.0001);
  const inside = select(rim.zw.greaterThan(0.0005), rim.zw.sub(rim.xy.abs()), vec2(EDGE_RANGE));
  const round = smoothstep(reach, vec2(0), inside).toVar();
  const corner = max(round.x, round.y).toVar();
  const bend = round.mul(round).mul(sign(rim.xy)).mul(0.75);

  // mud walls
  const jitter = close.b.sub(0.5);
  const wear = (where) => texture(layers.wear, where.div(WALL));
  const level = age
    .mul(0.17)
    .add(0.88)
    .add(care.mul(0.35))
    .sub(corner.mul(0.12))
    .sub(smoothstep(0.8, 0, p.y).mul(0.05))
    .toVar();
  const gone = (w) => smoothstep(level.sub(0.012), level.add(0.012), w.r.add(jitter.mul(0.05))).mul(upright);
  const crackAt = (w) => smoothstep(0.86, 0.97, w.g.add(jitter.mul(0.16)).add(age.mul(0.08)).sub(care.mul(0.3))).mul(upright);
  const patchAt = (w) => smoothstep(0.42, 0.52, w.b.add(jitter.mul(0.08))).mul(smoothstep(-0.35, 0.1, local.add(age)));
  const reliefAt = (w) =>
    patchAt(w)
      .mul(0.004)
      .sub(crackAt(w).mul(0.0045).mul(gone(w).oneMinus()))
      .sub(gone(w).mul(COAT));

  const here = wear(metres).toVar(),
    bare = gone(here)
      .mul(smoothstep(0.7, 0.9, mud))
      .toVar();
  const step = near.mul(0.0012).max(0.003).toVar(),
    flat = reliefAt(here).toVar();
  const fall = vec2(reliefAt(wear(metres.add(vec2(step, 0)))), reliefAt(wear(metres.add(vec2(0, step)))))
    .sub(flat)
    .div(step)
    .clamp(-1.3, 1.3)
    .mul(mud)
    .toVar();

  // the coat of plaster throws a small shadow on the bricks
  const light = cameraViewMatrix.transformDirection(sun).mul(TBNViewMatrix),
    slant = light.xy.div(light.z.max(0.22));
  const shaded = bare.mul(gone(wear(metres.add(slant.mul(COAT)))).oneMinus()).mul(0.5);
  const crack = crackAt(here)
      .mul(smoothstep(0.7, 0.9, mud))
      .mul(bare.oneMinus())
      .toVar(),
    patch = patchAt(here).mul(mud).toVar();

  const deepAt = metres.sub(eye.mul(COAT)).div(list[under].size);
  const brick = texture(layers.colour, deepAt).depth(below),
    brickTilt = texture(layers.slope, deepAt).depth(below).rg.mul(2).sub(1);
  const fresh = mix(vec3(1.1, 1.07, 1.0), vec3(0.87, 0.85, 0.83), smoothstep(-0.3, 0.3, mx_noise_float(p.mul(0.8).add(9))));
  let colour = mix(paint.rgb.mul(mix(vec3(1), fresh, patch)), brick.rgb.mul(0.86), bare);
  colour = mix(colour, vec3(0.62, 0.47, 0.26), straw.mul(0.4)).mul(tone);

  // rain washes the wall in dark runs, the ground feeds damp into its foot and leaves a line of salt
  const run = smoothstep(0.42, 0.85, here.a)
    .mul(smoothstep(-0.15, 0.45, age.add(local.mul(0.35))))
    .mul(upright);
  const damp = p.y.sub(age.mul(0.3)).sub(local.mul(0.13)).sub(here.r.mul(0.35)).toVar();
  const wet = smoothstep(0.28, -0.12, damp),
    salt = smoothstep(0.2, 0.3, damp).mul(smoothstep(0.52, 0.32, damp));
  const soak = run.mul(care.oneMinus()).mul(0.3).add(wet.mul(0.34)).mul(mud).mul(upright);
  colour = colour.mul(soak.oneMinus()).mul(mix(vec3(1), vec3(0.96, 1, 1.02), soak));
  colour = mix(
    colour,
    vec3(0.58, 0.52, 0.44),
    salt
      .mul(smoothstep(0.45, 0.7, close.b.add(local.mul(0.2))))
      .mul(0.55)
      .mul(mud)
      .mul(upright),
  );

  // hands and shoulders polish the corners of wood, and mud corners crumble pale
  const rub = corner.mul(smoothstep(0.32, 0.62, close.b.add(local.mul(0.25)))).toVar();
  colour = colour.mul(rub.mul(0.38).add(1)).mul(crack.mul(0.62).oneMinus()).mul(shaded.oneMinus());

  const wood = kind.y,
    bleach = smoothstep(0.03, 0.24, open).mul(wood).toVar();
  const grey = colour.dot(vec3(0.34, 0.46, 0.2)).mul(vec3(1.12, 1.03, 0.92));
  const dry = smoothstep(-0.5, 0.5, local.add(age))
    .mul(0.35)
    .add(smoothstep(0.35, 0.65, paint.a).mul(0.4));
  colour = mix(colour, grey, bleach.mul(dry));
  colour = colour.mul(mix(vec3(1), vec3(0.62, 0.52, 0.43), wood.mul(bleach.oneMinus())));
  const splashed = smoothstep(0.45, 0, p.y.add(close.b.mul(0.2)))
    .mul(wood)
    .mul(upright);
  colour = colour.mul(splashed.mul(0.4).oneMinus());

  // the net of fine cracks in an old glaze
  const isWare = grainOf.y.sub(GRAIN_NAMES.indexOf('ware')).abs().lessThan(0.5);
  const isMetal = grainOf.y.sub(GRAIN_NAMES.indexOf('metal')).abs().lessThan(0.5);
  const glazed = select(isWare, smoothstep(0.5, 0.3, gloss), float(0)).toVar();
  colour = colour.mul(
    close.a
      .mul(glazed)
      .mul(smoothstep(4, 1, near))
      .mul(0.34)
      .oneMinus(),
  );

  const base = mix(steep(tilt).add(lying.mul(glazed.mul(0.75).oneMinus())), steep(brickTilt).add(lying), bare);
  return {
    colour,
    slope: base.sub(fall).add(bend),
    high: paint.a,
    rough: select(isMetal, close.a.mul(0.3), float(0))
      .sub(rub.mul(0.1))
      .sub(wood.mul(bleach.oneMinus()).mul(0.22))
      .sub(wet.mul(mud).mul(0.12))
      .add(jitter.mul(-0.12)),
    glazed,
  };
}

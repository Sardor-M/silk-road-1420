import {
  Fn,
  If,
  attribute,
  cameraPosition,
  clamp,
  float,
  max,
  mix,
  normalWorldGeometry,
  positionWorld,
  rotate,
  select,
  smoothstep,
  texture,
  time,
  vec2,
  vec3,
} from 'three/tsl';
import { SOIL } from '../../../nature/tiles.js';
import { STONE_TILES } from './stoneTiles.js';
import { FACE_MEAN, PALE, Skin, strat } from './stone.js';
import { dice, flatSlope, readTile, slopeOf, spotOn } from './tiling.js';

const FACE = STONE_TILES.indexOf('face'),
  PEBBLES = STONE_TILES.indexOf('pebbles'),
  SCREE = STONE_TILES.indexOf('scree');

/**
 * The ground: packed earth on the road, river gravel by the water, broken rock under the cliffs, thin turf between.
 * nearAt and brookAt read what lies near a point (materials.js).
 */
export function createSoil({ tex, nearAt, brookAt, quality }) {
  const { soil, stone, blots, prints } = tex,
    { detail, temporal } = quality;
  const cloudAt = (at) => texture(blots, at).b.sub(0.5);

  return Fn(() => {
    const hollow = attribute('hollow', 'float').toVar();
    const world = positionWorld.xz,
      n = normalWorldGeometry,
      away = positionWorld.sub(cameraPosition).length().toVar();
    const near = nearAt(positionWorld).mul(255).toVar(),
      brook = brookAt(positionWorld, near).toVar();
    const edge = near.r.sub(128).div(10),
      road = near.g.div(5),
      rubble = near.a.div(60);
    const chance = dice(temporal).toVar(),
      chance2 = chance.mul(7.13).fract();
    const cloud = cloudAt(world.div(19)).toVar(),
      slow = cloudAt(world.yx.div(61).add(0.3)).toVar(),
      spots = cloudAt(world.div(5.3))
        .mul(smoothstep(110, 35, away).mul(0.85).add(0.15))
        .toVar();

    // under water the bed swims a little, as seen through ripples
    const under = smoothstep(0.24, 0.0, brook).toVar(),
      at = world.toVar();
    If(under.greaterThan(0), () => {
      const stir = (size, speed) =>
        texture(blots, world.div(size).add(vec2(time.mul(speed), time.mul(speed * -0.7))))
          .level(1)
          .rb.sub(0.5);
      at.addAssign(stir(2.3, 0.05).add(stir(1.1, -0.08)).mul(under).mul(0.045));
    });
    const spot = spotOn(at);

    // earth in two copies, turned against each other; turf where it is damp or level and far from the road
    const damp = smoothstep(6, 0.4, brook.add(cloud.mul(8))).toVar();
    const trodden = smoothstep(3.4, 1.0, road.add(spots.mul(4)));
    const wild = smoothstep(12, 38, road).toVar();
    const grown = spots.add(cloud.mul(0.8)).add(damp.mul(0.35)).add(wild.mul(0.22)).sub(trodden.mul(0.7));
    const grass = smoothstep(0.0, 0.32, grown)
      .mul(smoothstep(0.62, 0.86, n.y))
      .toVar();
    const isTurf = chance.lessThan(smoothstep(0.2, 0.75, grass.add(chance2.sub(0.5).mul(0.2)))),
      turned = chance2.lessThan(smoothstep(-0.03, 0.03, cloud));
    const ground = readTile(soil, select(isTurf, SOIL.turf, select(turned, SOIL.dust, SOIL.earth)), spot, 1.9);
    const slope = ground.slope.toVar(),
      height = ground.height.toVar();
    const color = ground.color.mul(select(isTurf, mix(vec3(1.72, 1.42, 0.86), vec3(1.05, 1.2, 0.72), damp), vec3(1.02, 0.96, 0.9))).toVar();
    color.mulAssign(slow.mul(0.8).add(cloud.mul(0.5)).add(1));

    // stones, showing first through their highest points: round ones from the river, sharp ones from the cliffs
    const steep = smoothstep(0.93, 0.76, n.y.add(cloud.mul(0.2)));
    const fallen = smoothstep(0.8, 2.6, brook).mul(max(smoothstep(0.05, 0.6, rubble), steep));
    const amount = max(
      max(smoothstep(2.6, 0.5, brook.add(spots.mul(3))), smoothstep(0.25, 1.3, rubble.add(cloud.mul(1.6)))),
      max(steep.mul(0.9), smoothstep(-0.02, 0.35, cloud.add(spots.mul(0.7))).mul(0.62)),
    )
      .mul(
        max(
          under,
          smoothstep(0.4, 2.6, road.add(spots.mul(3)))
            .mul(0.45)
            .add(0.55),
        ),
      )
      .toVar();
    If(amount.greaterThan(0.12), () => {
      const sharp = chance2.lessThan(smoothstep(0.35, 0.65, fallen));
      const stones = readTile(stone, select(sharp, SCREE, PEBBLES), spot, select(sharp, float(2), float(2.4)), { angle: 0.4 });
      const shown = smoothstep(0.0, 0.16, stones.height.add(amount.mul(1.15)).sub(0.62).sub(height.mul(0.35))).toVar();
      const dull = mix(stones.color, vec3(stones.color.dot(vec3(0.34))), 0.45);
      color.assign(mix(color, dull.mul(select(sharp, vec3(1.55, 1.33, 1.02), vec3(1.3, 1.12, 0.88))), shown));
      slope.assign(mix(slope, stones.slope, shown));
      height.assign(mix(height, stones.height, shown));
    });

    // from the air one tile beside another would show as a pattern
    const plain = mix(vec3(0.2, 0.158, 0.106), vec3(0.15, 0.128, 0.056), grass).mul(slow.mul(0.8).add(cloud.mul(0.5)).add(1));
    color.assign(mix(color, plain, smoothstep(18, 75, away).mul(0.95)));

    const lean = flatSlope(slope).toVar();
    If(wild.greaterThan(0.01), () => {
      // three sizes of patches, turned against each other so that they never line up
      const big = cloudAt(rotate(world, float(0.7)).div(173)).toVar(),
        middle = cloudAt(rotate(world, float(2.1)).div(47)).toVar(),
        small = cloudAt(rotate(world, float(1.2)).div(11.7)).toVar();
      const uneven = middle.mul(0.6).add(small.mul(0.4)).toVar(),
        gully = hollow.add(uneven.mul(1.1)).toVar();
      const soft = height
        .mul(smoothstep(60, 15, away).add(0.6))
        .add(1)
        .toVar();

      // earth washed into the hollows carries the grass; ridges are swept down to pale stones
      const green = smoothstep(-0.12, 0.4, gully.add(big.mul(1.3)))
        .mul(smoothstep(0.62, 0.84, n.y.add(small.mul(0.12))))
        .toVar();
      const blades = cloudAt(rotate(world, float(0.5)).div(1.7)).add(cloudAt(world.yx.div(0.61)).mul(0.6));
      const tufts = mix(smoothstep(-0.12, 0.16, blades), smoothstep(-0.2, 0.2, small), smoothstep(8, 40, away)).toVar();
      const straw = tufts.mul(smoothstep(-0.12, 0.12, middle.add(small.mul(0.7)).add(0.05))).mul(0.8);
      const earth = mix(
        mix(vec3(0.215, 0.165, 0.108), vec3(0.13, 0.094, 0.06), smoothstep(0.1, 0.75, gully)),
        vec3(0.27, 0.222, 0.112),
        straw,
      );
      const meadow = mix(vec3(0.2, 0.172, 0.08), vec3(0.102, 0.106, 0.044), smoothstep(0.0, 0.6, gully.add(small))).mul(
        tufts.mul(0.5).add(0.72),
      );
      const skin = mix(earth, meadow, green)
        .mul(big.mul(0.7).add(uneven.mul(0.7)).add(1))
        .mul(soft)
        .toVar();
      const swept = smoothstep(0.12, 0.5, hollow.negate().add(uneven.mul(1.6)));
      const rubbly = max(swept.mul(0.75), smoothstep(0.86, 0.72, n.y.add(uneven.mul(0.22))).mul(green.mul(-0.6).add(1)));
      // stones as big as a fist near the eye, blocks as big as a sheep further off
      const rubble = readTile(stone, SCREE, spot, 7.3, { angle: 1.1 }),
        blocks = readTile(stone, SCREE, spot, 23, { angle: 2.3, shift: vec2(0.3, 0.6) });
      const pile = rubble.height.add(blocks.height).toVar(),
        lying = smoothstep(0.0, 0.22, pile.add(rubbly.mul(1.5)).add(small.mul(0.5)).sub(0.72)).toVar();
      const grey = rubble.color
        .add(blocks.color)
        .mul(0.5)
        .mul(vec3(1.55, 1.36, 1.1));
      skin.assign(mix(skin, grey.mul(small.add(middle).mul(0.6).add(1)), lying));
      lean.addAssign(flatSlope(rubble.slope.add(blocks.slope)).mul(lying.mul(0.8)).mul(wild));

      // low scrub: dark dots that crowd in the gullies and thin out between them
      const dots = texture(blots, rotate(world, float(2.6)).div(29)).r,
        crowd = smoothstep(0.05, 0.6, gully.add(middle));
      const scrub = smoothstep(0.5, 0.62, dots)
        .mul(smoothstep(0.42, 0.6, texture(blots, world.div(7.3).add(0.2)).b.add(crowd.mul(0.25))))
        .mul(crowd)
        .toVar();
      skin.assign(mix(skin, vec3(0.05, 0.062, 0.024).mul(soft), scrub.mul(0.85)));
      color.assign(mix(color, skin, wild));

      // where it is too steep for any of this the rock itself stands out
      const bare = smoothstep(0.69, 0.58, n.y.add(uneven.mul(0.3)))
        .mul(wild)
        .toVar();
      If(bare.greaterThan(0.01), () => {
        const alongZ = chance.lessThan(smoothstep(0.4, 0.6, n.x.abs().div(n.x.abs().add(n.z.abs()).add(1e-4)))).toVar(),
          bed = strat(positionWorld).add(uneven.mul(3));
        const a = spotOn(vec2(world.y, bed)),
          b = spotOn(vec2(world.x, bed));
        const face = { at: select(alongZ, a.at, b.at), dx: select(alongZ, a.dx, b.dx), dy: select(alongZ, a.dy, b.dy) };
        const close = readTile(stone, FACE, face, 4.7),
          wide = readTile(stone, FACE, face, 19, { shift: vec2(0.37, 0.11) }),
          rise = close.slope.mul(0.7).add(wide.slope).toVar();
        const rock = PALE.mul(mix(vec3(1), close.color.div(FACE_MEAN), 0.5)).mul(mix(vec3(1), wide.color.div(FACE_MEAN), 0.6));
        color.assign(mix(color, rock.mul(big.add(uneven.mul(0.6)).add(0.92)), bare));
        height.assign(mix(height, close.height, bare));
        lean.assign(mix(lean, select(alongZ, vec3(0, rise.y, rise.x), vec3(rise.x, rise.y, 0)), bare));
      });
    });

    // the track itself: beaten flat and full of prints
    const track = smoothstep(2.7, 0.7, road.add(spots.mul(2.2)))
      .mul(under.oneMinus())
      .toVar();
    If(track.greaterThan(0.01).and(away.lessThan(60)), () => {
      const print = (angle, size, shift) => {
        const lay = (v) => rotate(v, float(angle)).div(size);
        const s = texture(prints, lay(spot.at).add(shift)).grad(lay(spot.dx), lay(spot.dy)).toVar();
        return vec3(rotate(slopeOf(s.rg), float(-angle)), s.b.sub(0.5));
      };
      const steps = print(0.2, 7, 0)
        .add(print(1.8, 8.3, 0.4).mul(0.8))
        .mul(track)
        .mul(smoothstep(48, 14, away))
        .toVar();
      lean.assign(lean.mul(track.mul(-0.4).add(1)).add(flatSlope(steps.xy).mul(0.7)));
      color.assign(mix(color, vec3(0.4, 0.325, 0.235).mul(height.mul(0.5).add(1)), track.mul(0.55)));
      color.mulAssign(clamp(steps.z.mul(1.6).add(1), 0.6, 1.12));
    });

    if (detail > 0) {
      If(away.lessThan(6).and(under.lessThan(0.5)), () => {
        const grit = readTile(soil, SOIL.grit, spot, 0.3, { angle: 0.6 }),
          close = smoothstep(6, 1.5, away).toVar();
        lean.addAssign(flatSlope(grit.slope).mul(close).mul(0.7));
        color.mulAssign(mix(vec3(1), grit.color.mul(4.6), close.mul(0.5)));
      });
    }

    // damp at the water's edge, dark below it, and bright threads of light dancing on the bed
    const wet = smoothstep(0.75, 0.05, brook.add(spots.mul(0.9)).add(height.mul(0.8))).toVar();
    color.mulAssign(mix(vec3(1), mix(vec3(0.46, 0.44, 0.42), vec3(1.02, 1.22, 1.12), under), wet));
    If(under.greaterThan(0), () => {
      const web = (size, speed) =>
        texture(blots, world.div(size).add(time.mul(speed)))
          .level(0.5)
          .b.sub(0.5)
          .abs();
      const threads = smoothstep(0.075, 0.0, web(3.4, 0.03).add(web(2.6, -0.033).mul(0.7)));
      color.mulAssign(threads.mul(under).mul(1.1).add(1));
    });

    return Skin({
      color,
      normal: n.sub(lean).normalize(),
      roughness: mix(float(0.95), 0.42, wet),
      hollow: clamp(height.mul(1.4).add(1), 0.45, 1).mul(smoothstep(-1.4, 1.6, edge).mul(0.22).add(0.78)),
    });
  })().toVar();
}

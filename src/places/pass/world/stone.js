import {
  Fn,
  If,
  cameraPosition,
  clamp,
  float,
  max,
  mix,
  positionWorld,
  select,
  sin,
  smoothstep,
  struct,
  texture,
  vec2,
  vec3,
} from 'three/tsl';
import { BEDS } from './textures.js';
import { SEEPS } from './seeps.js';
import { STONE_TILES } from './stoneTiles.js';
import { bend, dice, flatSlope, readTile, spotOn } from './tiling.js';

const LAYER = Object.fromEntries(STONE_TILES.map((name, i) => [name, i]));
/** Metres covered by one repeat of each layer. */
const SIZE = { rock: 3, face: 3.4, grain: 0.5, crust: 1.1 };
/** Average colour of the broken face, by which its large copy is divided. */
export const FACE_MEAN = vec3(0.235, 0.205, 0.165);
export const PALE = vec3(0.385, 0.322, 0.242);

export const Skin = struct({ color: 'vec3', normal: 'vec3', roughness: 'float', hollow: 'float' }, 'PassSkin');

/** Height in the pile of layers, as in tools/pass/shape.py. */
export const strat = (p) =>
  p.y
    .add(p.x.mul(0.16))
    .sub(p.z.mul(0.27))
    .add(sin(p.x.div(61).add(p.z.div(83))).mul(2.2))
    .add(sin(p.z.div(37).sub(p.x.div(53)).add(1.3)).mul(1.1));

const seepAt = (p) => SEEPS.map(([x, z, r]) => smoothstep(r, r * 0.35, p.xz.sub(vec2(x, z)).length())).reduce((a, b) => max(a, b));

/**
 * Limestone. p and n are the place and direction in the frame of the bedrock, q the height among the beds, up how far
 * the face looks at the sky. The pictures lie along the beds on whichever side of a cube the face is nearest to.
 */
export function createStone({ tex, bedMap, quality }) {
  const { stone: tiles, blots } = tex,
    { detail, temporal } = quality;

  return ({ p, n, q, up, loose = false, wet = float(0) }) =>
    Fn(() => {
      const away = positionWorld.sub(cameraPosition).length().toVar(),
        chance = dice(temporal).toVar();
      const flat = n.y.abs(),
        side = n.xz.abs().pow(4).toVar();
      const level = chance.lessThan(smoothstep(0.72, 0.88, flat)).toVar();
      const alongZ = chance.lessThan(smoothstep(0.38, 0.62, side.x.div(side.x.add(side.y).add(1e-4)))).toVar();
      const pick = (top, a, b) => select(level, top, select(alongZ, a, b));
      const spread = spotOn(vec2(p.z, q)),
        across = spotOn(vec2(p.x.add(1.3), q)),
        above = spotOn(p.xz);
      const spot = {
        at: pick(above.at, spread.at, across.at).toVar(),
        dx: pick(above.dx, spread.dx, across.dx).toVar(),
        dy: pick(above.dy, spread.dy, across.dy).toVar(),
      };
      const inWorld = (s) => pick(flatSlope(s), vec3(0, s.y, s.x), vec3(s.x, s.y, 0));

      // every bed has its own colour and strength: hard ones break in plain faces, soft ones split into thin sheets
      const cloud = texture(blots, p.xz.add(p.yy.mul(0.7)).div(23)).b.toVar();
      const at = q
        .add(cloud.sub(0.5).mul(0.8))
        .sub(BEDS.from)
        .div(BEDS.to - BEDS.from);
      const bed = texture(bedMap, vec2(at, 0.5)).toVar();
      const plain = level.or(chance.lessThan(smoothstep(0.46, 0.6, bed.a))).toVar();
      const layer = select(plain, LAYER.face, LAYER.rock),
        size = select(plain, float(SIZE.face), float(SIZE.rock));

      if (detail > 1) {
        // near the eye the deep places slide behind the high ones
        If(away.lessThan(8), () => {
          const look = cameraPosition.sub(p).toVar(),
            depth = pick(look.y, look.x, look.z).abs().max(away.mul(0.3)).toVar();
          const facing = smoothstep(0.35, 0.7, depth.div(away)).mul(smoothstep(8, 3, away));
          const slide = pick(look.xz, look.zy, look.xy)
            .div(depth)
            .mul(facing)
            .mul(loose ? 0 : 0.09)
            .toVar();
          const start = spot.at.toVar();
          for (let i = 0; i < 2; i++) {
            const height = texture(tiles.color, spot.at.div(size)).depth(layer).grad(spot.dx.div(size), spot.dy.div(size)).a;
            spot.at.assign(start.add(slide.mul(height.sub(0.6))));
          }
        });
      }
      const fine = readTile(tiles, layer, spot, size),
        broad = readTile(tiles, LAYER.face, spot, 14.3, { shift: vec2(0.21) });
      const far = smoothstep(18, 95, away).toVar();
      const color = mix(fine.color.mul(PALE.div(FACE_MEAN)), PALE, far.mul(0.42).add(0.2)).toVar();
      color.mulAssign(
        mix(vec3(1), broad.color.div(FACE_MEAN), 0.3)
          .mul(bed.rgb)
          .mul(255 / 150),
      );
      const slope = fine.slope
        .mul(select(level, float(0.4), far.mul(-0.65).add(0.95)))
        .add(broad.slope.mul(0.7))
        .toVar();
      const height = fine.height.toVar(),
        rough = float(0.9).toVar();

      // rain leaves dark streaks, iron leaves rust between them
      const along = select(alongZ, p.z, p.x),
        steep = smoothstep(0.75, 0.35, flat).toVar();
      const wide = texture(blots, vec2(along.div(9.5), p.y.div(31))).g;
      const thin = texture(blots, vec2(along.div(3.7).add(0.4), p.y.div(19))).g.toVar();
      if (!loose) {
        const tar = smoothstep(0.53, 0.76, wide.mul(0.62).add(thin.mul(0.38)).add(cloud.sub(0.5).mul(0.5))).mul(steep);
        color.mulAssign(mix(vec3(1), vec3(0.5, 0.47, 0.46), tar.mul(0.85)));
        rough.subAssign(tar.mul(0.16));
      }
      const rust = smoothstep(0.5, 0.24, thin.add(cloud.sub(0.5).mul(0.6))).mul(steep);
      color.assign(mix(color, color.mul(vec3(1.3, 0.98, 0.62)), rust.mul(0.5)));

      // lichen grows where there is light and damp; from afar only its colour is left
      const patch = smoothstep(
        0.44,
        0.62,
        texture(blots, spot.at.div(5.7).add(0.13))
          .b.add(up.mul(loose ? 0 : 0.1))
          .add(n.x.mul(0.05)),
      ).toVar();
      If(patch.greaterThan(0.02).and(away.lessThan(70)), () => {
        const crust = readTile(tiles, LAYER.crust, spot, SIZE.crust);
        const cover = crust.height
          .add(0.5)
          .mul(patch)
          .mul(smoothstep(-0.32, -0.05, fine.height))
          .toVar();
        color.assign(mix(color, crust.color.mul(vec3(0.8, 0.74, 0.62)), cover.mul(smoothstep(70, 25, away).mul(0.45).add(0.2))));
        slope.addAssign(
          crust.slope
            .mul(cover)
            .mul(smoothstep(16, 6, away))
            .mul(0.5),
        );
      });
      // the skin of the stone, within a few steps
      If(away.lessThan(11), () => {
        const skin = readTile(tiles, LAYER.grain, spot, SIZE.grain),
          near = smoothstep(11, 4, away).toVar();
        color.mulAssign(mix(vec3(1), skin.color.div(vec3(0.225, 0.208, 0.183)), near.mul(0.8)));
        slope.addAssign(skin.slope.mul(near).mul(0.9));
      });

      // dust, crumbs and dry moss on every ledge
      const ledge = up.sub(height.mul(0.35)).add(cloud.sub(0.5).mul(0.5));
      const dusty = smoothstep(0.55, 0.88, ledge)
        .mul(loose ? 0.4 : 0.7)
        .toVar();
      const dust = mix(vec3(0.225, 0.172, 0.112), vec3(0.175, 0.15, 0.08), smoothstep(0.55, 0.7, thin).mul(loose ? 0 : 1)).mul(
        broad.height.add(1.1),
      );
      color.assign(mix(color, dust.mul(height.add(1)), dusty));
      slope.mulAssign(dusty.mul(-0.6).add(1));

      // water that seeps from the wall, and what the brook splashes
      const seep = loose
        ? float(0)
        : seepAt(p)
            .mul(smoothstep(0.4, 0.68, thin.add(wide).mul(0.5)))
            .mul(steep)
            .toVar();
      color.assign(
        mix(
          color,
          vec3(0.075, 0.095, 0.022).mul(height.mul(1.2).add(1)),
          float(seep)
            .mul(smoothstep(0.62, 0.4, thin))
            .mul(0.6),
        ),
      );
      const soaked = max(wet, seep);
      color.mulAssign(mix(vec3(1), vec3(0.52, 0.5, 0.48), soaked));
      if (loose) color.mulAssign(0.9);

      return Skin({
        color,
        normal: bend(n, inWorld(slope)),
        roughness: mix(rough, 0.26, soaked),
        hollow: clamp(height.mul(1.5).add(0.95), 0.4, 1),
      });
    })().toVar();
}

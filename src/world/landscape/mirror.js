import * as THREE from 'three/webgpu';
import {
  cameraViewMatrix,
  dot,
  exp,
  Fn,
  float,
  If,
  length,
  Loop,
  max,
  min,
  mix,
  mx_noise_float,
  positionWorld,
  pow,
  reflectVector,
  roughness,
  select,
  smoothstep,
  step,
  time,
  uniform,
  uniformArray,
  vec2,
  vec3,
} from 'three/tsl';
import { TREES as KINDS } from '../../nature/plants/kinds.js';

const EARTH = vec3(0.36, 0.27, 0.18),
  LEAVES = vec3(0.085, 0.115, 0.03),
  BARK = vec3(0.1, 0.07, 0.045);
/** Metres to whatever a ray hits, when it hits nothing. */
const NOTHING = 1e4;
const FLAME = vec3(1, 0.5, 0.2);

/** A tree as an egg of leaves on a stem: middle of the crown and its half width, then half its height and the foot of the crown. */
function egg({ x, z, kind, height }) {
  const {
      height: grown,
      crown: [wide, low, high],
    } = KINDS[kind],
    half = ((high - low) / 2) * height;
  return [
    [x, low * height + half, z, (wide * height) / grown],
    [half, low * height],
  ];
}

/**
 * What still water shows. The scene's own environment is no mirror: it is made for soft light, so it is paler and brighter
 * than the sky above it, and it knows no trees or walls. Here the sky is worked out again in the mirrored direction, with
 * the trees, walls and buildings around the water as simple shapes. A second picture of the place would cost far more.
 *   blocks = [{ x0, x1, z0, z1 }, height, lamplight on it at night]
 *   walls  = [[x, z], [x, z], height, whether it is a row of trees]
 *   trees  = { x, z, height, kind }
 */
export function createMirror(sky, { blocks = [], walls = [], trees = [] } = {}) {
  const u = sky.uniforms,
    eggs = trees.map(egg);
  const lows = uniformArray(blocks.map(([f, , lit = 0]) => new THREE.Vector4(f.x0, -2, f.z0, lit)));
  const highs = uniformArray(blocks.map(([f, top]) => new THREE.Vector3(f.x1, top, f.z1)));
  const ends = uniformArray(walls.map(([a, b]) => new THREE.Vector4(...a, b[0] - a[0], b[1] - a[1])));
  const tops = uniformArray(walls.map(([, , top, leafy]) => new THREE.Vector2(top, leafy ? 1 : 0)));
  const crowns = uniformArray(eggs.map(([c]) => new THREE.Vector4(...c)));
  const stems = uniformArray(eggs.map(([, s]) => new THREE.Vector2(...s)));
  const soft = uniform(new THREE.Color()).onRenderUpdate((_, self) => {
    const { horizon, zenith, shade, fill, skyIntensity } = sky.values;
    self.value.setRGB(...horizon.map((c, i) => ((c + zenith[i]) / 2 + shade[i]) * fill * skyIntensity));
  });
  const sunlight = uniform(0).onRenderUpdate(() => sky.values.sunIntensity / Math.PI);
  const lamps = uniform(0).onRenderUpdate(() => sky.values.lamps);

  function skyAt(d) {
    const flat = d.xz.normalize(),
      toward = dot(u.sunDir.xz.normalize(), flat).mul(0.5).add(0.5).clamp(0, 1).toVar();
    const color = mix(u.horizon, u.zenith, pow(d.y, 0.48)).toVar();
    const band = pow(toward, 5)
        .mul(exp(d.y.mul(-7)))
        .mul(0.62),
      halo = pow(max(dot(d, u.sunDir), 0), 22).mul(0.55);
    color.addAssign(u.glow.mul(u.glowPower).mul(band.add(halo)));
    const p = d.xz.div(d.y.max(0.045).add(0.12)).mul(1.15),
      drift = vec2(time.mul(0.0022), time.mul(0.0011));
    const streaks = mx_noise_float(vec3(p.x.mul(0.55).add(drift.x), p.y.mul(1.7).add(drift.y), 1.7)).add(
      mx_noise_float(vec3(p.x.mul(1.3), p.y.mul(3.6), 4.1)).mul(0.4),
    );
    const cover = smoothstep(0.04, 0.62, streaks.mul(0.9).add(u.cloudAmount.sub(0.42))).mul(smoothstep(0.015, 0.16, d.y));
    const lit = u.cloud.mul(toward.mul(1.15).add(0.18)).add(u.horizon.mul(0.22));
    return mix(color, lit, cover.mul(0.72).mul(u.cloudAmount.mul(1.25)).min(1)).mul(u.skyIntensity);
  }

  const look = Fn(([radiance, share]) => {
    const out = vec3(radiance).toVar();
    If(share.greaterThan(0.01), () => {
      const d = vec3(reflectVector.x, reflectVector.y.max(0.012), reflectVector.z)
        .add(vec3(1e-4, 0, 1e-4))
        .normalize()
        .toVar();
      const from = positionWorld,
        color = vec3(0).toVar(),
        nearest = float(NOTHING).toVar();
      const leaves = mx_noise_float(d.mul(15)).mul(1.2).toVar(),
        level = length(d.xz).toVar();
      const green = LEAVES.mul(soft).mul(leaves.mul(0.5).add(1)).add(LEAVES.mul(u.sunColor).mul(sunlight).mul(0.35)).toVar();
      const earth = (facing) => EARTH.mul(soft.add(u.sunColor.mul(sunlight).mul(facing)));

      if (blocks.length)
        Loop(blocks.length, ({ i }) => {
          const low = lows.element(i),
            a = low.xyz.sub(from).div(d),
            b = highs.element(i).sub(from).div(d);
          const into = min(a, b),
            beyond = max(a, b);
          const enter = max(into.x, into.z).toVar(),
            leave = min(beyond.x, beyond.z).toVar(),
            within = enter.lessThan(0).toVar();
          // from inside a block, in a courtyard, it is the far wall that shows
          const hit = select(within, leave, enter).toVar(),
            side = select(within, step(beyond.x, beyond.z), step(into.z, into.x));
          const reached = hit.greaterThan(0).and(hit.lessThan(beyond.y)).and(enter.lessThan(leave));
          If(reached.and(hit.lessThan(nearest)), () => {
            const facing = mix(d.z.sign().mul(u.sunDir.z), d.x.sign().mul(u.sunDir.x), side).negate().max(0);
            nearest.assign(hit);
            color.assign(earth(facing).add(FLAME.mul(low.w).mul(lamps)));
          });
        });
      if (walls.length)
        Loop(walls.length, ({ i }) => {
          const end = ends.element(i),
            top = tops.element(i),
            to = end.xy.sub(from.xz).toVar(),
            along = end.zw;
          const turned = d.x.mul(along.y).sub(d.z.mul(along.x)).toVar();
          const hit = to.x.mul(along.y).sub(to.y.mul(along.x)).div(turned).toVar(),
            at = to.x.mul(d.z).sub(to.y.mul(d.x)).div(turned);
          const high = top.x.add(leaves.mul(top.y).mul(2.2)),
            reached = hit.greaterThan(0).and(at.greaterThan(0)).and(at.lessThan(1));
          If(reached.and(hit.lessThan(nearest)).and(from.y.add(d.y.mul(hit)).lessThan(high)), () => {
            const facing = vec2(along.y, along.x.negate()).normalize().mul(turned.sign()).dot(u.sunDir.xz).negate().max(0);
            nearest.assign(hit);
            color.assign(mix(earth(facing), green, top.y));
          });
        });
      If(nearest.equal(NOTHING), () => {
        color.assign(skyAt(d));
      });
      if (trees.length)
        Loop(trees.length, ({ i }) => {
          const crown = crowns.element(i),
            stem = stems.element(i),
            to = crown.xz.sub(from.xz).toVar();
          const ahead = dot(to, d.xz).div(level).toVar(),
            aside = to.x.mul(d.z).sub(to.y.mul(d.x)).div(level).abs();
          const up = from.y.add(d.y.div(level).mul(ahead));
          const bark = smoothstep(0.34, 0.24, aside).mul(step(up, stem.y.add(0.6)));
          const size = vec3(crown.w, stem.x, crown.w),
            o = from.sub(crown.xyz).div(size),
            v = d.div(size);
          const miss = length(o.sub(v.mul(dot(o, v).div(dot(v, v)))));
          const crownCover = smoothstep(1.04, 0.86, miss.add(leaves.mul(0.24)));
          const seen = step(0.5, ahead).mul(step(ahead, nearest));
          color.assign(mix(color, BARK.mul(soft), bark.mul(seen)));
          color.assign(mix(color, green, crownCover.mul(seen).mul(0.94)));
        });
      out.assign(mix(out, color, share));
    });
    return out;
  });

  /** Makes the smooth parts of a lit material mirror the surroundings. Whatever else lights it comes first. */
  return (material) => {
    const { setupLightingModel } = material;
    material.setupLightingModel = (...args) => {
      const model = setupLightingModel.apply(material, args),
        { indirectSpecular } = model;
      model.indirectSpecular = (builder) => {
        const { radiance } = builder.context;
        radiance.assign(look(radiance, smoothstep(0.3, 0.1, roughness)));
        indirectSpecular.call(model, builder);
      };
      return model;
    };
    return material;
  };
}

/** Dark still water for basins and troughs. `color` is what grows and floats in it. */
export function createStillWater(mirror, color = 0x10201b) {
  const material = new THREE.MeshStandardNodeMaterial({ name: 'still water', color, roughness: 0.05 });
  const ripple = (q, size, speed) => mx_noise_float(vec3(q.mul(size), time.mul(speed)));
  const p = positionWorld.xz,
    wave = (q) => ripple(q, 2.3, 0.3).add(ripple(q, 6.1, 0.5).mul(0.3));
  const e = 0.05,
    here = wave(p),
    east = wave(p.add(vec2(e, 0))),
    south = wave(p.add(vec2(0, e)));
  const slope = vec3(here.sub(east), e / 0.012, here.sub(south)).normalize();
  material.normalNode = slope.transformDirection(cameraViewMatrix);
  return mirror(material);
}

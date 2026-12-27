import * as THREE from 'three/webgpu';
import {
  Fn,
  cameraPosition,
  clamp,
  dot,
  exp,
  fract,
  hash,
  instanceIndex,
  max,
  mix,
  output,
  positionWorld,
  pow,
  smoothstep,
  texture,
  time,
  uint,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { FLOW } from './plan.js';
import { LAYOUT } from '../layout.js';

/** Metres of height in which the mist thins to a third, and metres round the eye that stay free of it. */
const DEPTH = 0.85,
  CLEAR = 46;
/** How thick it is at each time of day. */
const MIST = { dawn: 1, dusk: 0.35, night: 0.6, day: 0 };

/**
 * Everything the air does: distance haze in the colour of the sky behind it, and the thin mist that lies on
 * the river at sunrise. It stands in for scene.fog, so camels and people sink into the same mist as the land.
 */
export function createAir(ctx, ripples, heightAt) {
  const u = ctx.sky.uniforms,
    density = uniform(0.0014),
    mist = uniform(1);

  /** The sky's own colour in a direction, near the horizon. Same formula as src/sky, and at `last` 1 the very same colour. */
  const skyToward = Fn(([dir, last]) => {
    const flat = vec3(dir.x, 0, dir.z).normalize(),
      flatSun = vec3(u.sunDir.x, 0, u.sunDir.z).normalize();
    const toward = clamp(dot(flat, flatSun).mul(0.5).add(0.5), 0, 1);
    const band = pow(toward, 5).mul(mix(0.55, 0.62, last)),
      round = pow(max(dot(dir, u.sunDir), 0), 22).mul(mix(0.42, 0.55, last));
    const glow = u.glow.mul(u.glowPower).mul(band.add(round));
    const opposite = vec3(0.05, 0.021, 0.028)
      .mul(pow(toward.oneMinus(), 3))
      .mul(u.glowPower)
      .mul(mix(0.35, 0.21, last));
    return u.horizon.add(glow).add(opposite).mul(u.skyIntensity);
  });

  /** rgb: colour of the air between the eye and a point; a: how much of the view it takes. */
  const veil = Fn(([point]) => {
    const to = point.sub(cameraPosition),
      distance = to.length(),
      dir = to.div(distance);
    const last = smoothstep(600, 2600, distance).toVar(),
      color = skyToward(dir, last).toVar();
    const far = exp(distance.mul(density).pow(2).negate())
      .oneMinus()
      .mul(smoothstep(1200, 3200, distance).mul(0.03).add(0.97));
    // mist: density falls off with height, summed along the line of sight. The mirrored eye under the water sees the same
    const y0 = cameraPosition.y.abs(),
      y1 = point.y.abs(),
      rise = y1.sub(y0),
      slopes = rise.abs().greaterThan(0.02);
    const e0 = exp(y0.div(-DEPTH)),
      e1 = exp(y1.div(-DEPTH));
    const mean = slopes.select(e0.sub(e1).mul(DEPTH).div(slopes.select(rise, 1)).abs(), e0);
    const drift = texture(ripples, point.xz.div(170).sub(vec2(FLOW.x, FLOW.z).mul(time.mul(0.0022))))
      .b.sub(0.5)
      .mul(4)
      .add(1)
      .max(0.12);
    const low = exp(mean.mul(distance.sub(CLEAR).max(0)).mul(0.046).mul(mist).mul(drift).negate())
      .oneMinus()
      .mul(0.8);
    const glow = mix(
      pow(max(dot(dir, u.sunDir), 0), 6)
        .mul(0.5)
        .add(0.92),
      1,
      last,
    );
    return vec4(mix(color, color.mul(glow), low), far.oneMinus().mul(low.oneMinus()).oneMinus());
  });

  ctx.scene.fogNode = Fn(() => {
    const v = veil(positionWorld).toVar();
    return vec4(mix(output.rgb, v.rgb, v.a), output.a);
  })();

  function update() {
    density.value = ctx.scene.fog.density;
    mist.value = MIST[ctx.sky.time] ?? 0;
  }
  return { veil, update, object: createWisps(ctx, ripples, skyToward, mist, overWater(heightAt)) };
}

/** Reads 1 over the water and 0 over dry land, softly in between. */
function overWater(heightAt) {
  const { minX, maxX, minZ, maxZ } = LAYOUT.playable,
    AROUND = 80,
    N = 256,
    x0 = minX - AROUND,
    z0 = minZ - AROUND;
  const wide = maxX - minX + 2 * AROUND,
    deep = maxZ - minZ + 2 * AROUND,
    data = new Uint8Array(N * N);
  for (let k = 0; k < data.length; k++) {
    const x = x0 + (((k % N) + 0.5) / N) * wide,
      z = z0 + ((Math.floor(k / N) + 0.5) / N) * deep;
    data[k] = 255 * THREE.MathUtils.smoothstep(-heightAt(x, z), -0.1, 0.25);
  }
  const map = new THREE.DataTexture(data, N, N, THREE.RedFormat);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return (at) => texture(map, at.sub(vec2(x0, z0)).div(vec2(wide, deep))).r;
}

/** Scarves of mist sliding over the water. */
function createWisps(ctx, ripples, skyToward, mist, wet) {
  const COUNT = 70,
    box = vec2(230, 200),
    rand = (k) => hash(instanceIndex.add(uint(k * 1009)));
  const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  // they fill a box that goes along with the eye, and wrap round at its edges
  const home = vec2(rand(1), rand(2))
    .mul(box)
    .add(vec2(FLOW.x, FLOW.z).mul(time.mul(rand(3).mul(0.35).add(0.25))));
  const corner = cameraPosition.xz.sub(box.mul(0.5));
  const at = fract(home.sub(corner).div(box)),
    low = rand(4);
  const place = at.mul(box).add(corner);
  material.positionNode = vec3(place.x, low.mul(0.35).add(0.35), place.y);
  material.scaleNode = vec2(rand(5).mul(13).add(9), low.mul(0.9).add(1.0));
  const far = positionWorld.sub(cameraPosition),
    dir = far.normalize();
  const soft = smoothstep(0.5, 0.0, uv().sub(0.5).length());
  const shreds = texture(
    ripples,
    uv()
      .mul(vec2(0.24, 0.05))
      .add(vec2(rand(6).add(time.mul(0.004)), rand(7))),
  ).b;
  const torn = smoothstep(0.36, 0.66, shreds.add(soft.mul(0.12)));
  const edge = at.sub(0.5).abs(),
    inside = smoothstep(0.5, 0.36, max(edge.x, edge.y));
  // nothing near the water's surface or over the sand, or a hard line would show where it cuts through
  // from above they would be ovals lying on the river
  const beside = smoothstep(14, 5, cameraPosition.y);
  const clear = beside
    .mul(smoothstep(34, 60, far.length()))
    .mul(smoothstep(0.12, 0.7, positionWorld.y))
    .mul(wet(positionWorld.xz));
  material.opacityNode = soft.mul(torn).mul(inside).mul(clear).mul(mist).mul(0.4);
  material.colorNode = skyToward(dir, 0).mul(
    pow(max(dot(dir, ctx.sky.uniforms.sunDir), 0), 5)
      .mul(0.45)
      .add(0.95),
  );
  const wisps = new THREE.Sprite(material);
  wisps.count = COUNT;
  wisps.frustumCulled = false;
  wisps.renderOrder = 6;
  return wisps;
}

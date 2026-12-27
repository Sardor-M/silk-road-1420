import * as THREE from 'three/webgpu';
import {
  Fn,
  vec2,
  vec3,
  vec4,
  float,
  uniform,
  texture,
  positionWorld,
  cameraPosition,
  cameraNear,
  cameraFar,
  cameraWorldMatrix,
  viewportDepthTexture,
  perspectiveDepthToViewZ,
  max,
  min,
  dot,
  exp,
  pow,
  smoothstep,
  fract,
  sin,
  time,
  hash,
  instanceIndex,
  uint,
  uv,
  varying,
  step,
} from 'three/tsl';
import { MARKET } from '../layout.js';
import { MASK } from './roof.js';

const { yard } = MARKET,
  EAST = MARKET.wall + 1.2;

/**
 * Sunbeams under the reed roof. Every beam runs the same way, so the light along a line of sight is a line
 * drawn over the picture of the roof (drawMask in roof.js). The line is cut into a few pieces and the graphics
 * card's own stretched filter averages each one, which gives smooth shafts without noise.
 */
export function createBeams({ mask, tex, sky, detail }) {
  const u = sky.uniforms,
    strength = uniform(1),
    light = uniform(new THREE.Color());
  const span = vec2(MASK.x1 - MASK.x0, MASK.z1 - MASK.z0),
    corner = vec2(MASK.x0, MASK.z0);
  const slant = u.sunDir.xz.div(max(u.sunDir.y, 0.05));
  /** Where the sunlight at point p came through the roof, 0..1 over the mask. */
  const through = (p) =>
    p.xz
      .add(slant.mul(float(MASK.y).sub(p.y)))
      .sub(corner)
      .div(span);

  const material = new THREE.MeshBasicNodeMaterial({
    name: 'sunbeams',
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.BackSide,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  const STEPS = [10, 14, 20][detail],
    REACH = 58;
  material.colorNode = Fn(() => {
    const eye = cameraPosition,
      d = positionWorld.sub(eye).normalize().toVar();
    // the part of the line of sight inside the market
    const lo = vec3(MASK.x0, 0, yard.z).sub(eye).div(d).toVar(),
      hi = vec3(MARKET.x1 + 1.2, MASK.y, EAST)
        .sub(eye)
        .div(d)
        .toVar();
    const near = min(lo, hi),
      far = max(lo, hi);
    const ahead = cameraWorldMatrix.mul(vec4(0, 0, -1, 0)).xyz;
    const depth = perspectiveDepthToViewZ(viewportDepthTexture().r, cameraNear, cameraFar).negate().div(dot(d, ahead).max(0.05));
    const a = max(max(near.x, near.y), max(near.z, 1.2)).toVar(),
      b = min(min(far.x, far.y), min(far.z, min(depth, REACH))).toVar();
    const long = max(b.sub(a), 0).toVar(),
      sum = float(0).toVar();
    const across = vec2(d.x.sub(slant.x.mul(d.y)), d.z.sub(slant.y.mul(d.y))).toVar();
    for (let i = 0; i < STEPS; i++) {
      // short pieces close to the eye, long ones far away
      const t0 = (i / STEPS) ** 1.7,
        t1 = ((i + 1) / STEPS) ** 1.7,
        piece = long.mul(t1 - t0),
        t = a.add(long.mul((t0 + t1) / 2)),
        p = eye.add(d.mul(t));
      const run = across.mul(piece),
        side = vec2(run.y.negate(), run.x)
          .div(max(run.length(), 0.001))
          .mul(float(0.05).add(t.mul(0.004)));
      const sun = texture(mask, through(p)).grad(run.div(span), side.div(span)).r.sub(0.2).max(0).mul(1.25);
      const drift = texture(tex.earth, p.xz.mul(vec2(0.045, 0.06)).add(vec2(p.y.mul(0.07).add(time.mul(0.006)), p.y.mul(-0.05)))).level(
        3,
      ).b;
      const dust = smoothstep(0.3, 0.66, drift)
        .mul(0.95)
        .add(0.4)
        .mul(smoothstep(5.2, 1.0, p.y).mul(0.5).add(0.62));
      // close to the eye the air is clear, so that nobody near by turns into a ghost
      sum.addAssign(
        sun
          .mul(piece)
          .mul(dust)
          .mul(exp(t.mul(-0.035)))
          .mul(smoothstep(1.5, 9, t).mul(0.8).add(0.2)),
      );
    }
    const toward = max(dot(d, u.sunDir), 0);
    const glare = light
      .mul(sum)
      .mul(smoothstep(3, 20, depth).mul(0.65).add(0.35))
      .mul(pow(toward, 5).mul(2.0).add(pow(toward, 1.5).mul(0.42)).add(0.27))
      .mul(strength);
    return glare.div(glare.mul(4.2).add(1)); // a shaft adds a glow but never hides what is behind it
  })();
  const volume = new THREE.Mesh(
    new THREE.BoxGeometry(MASK.x1 - MASK.x0, MASK.y, EAST - yard.z).translate((MASK.x0 + MASK.x1) / 2, MASK.y / 2, (EAST + yard.z) / 2),
    material,
  );
  volume.renderOrder = 6;
  volume.matrixAutoUpdate = false;

  // specks of dust: they shine only where a beam passes through them
  const COUNT = [160, 420, 900][detail],
    room = vec3(15, 4.6, 15),
    wind = vec3(-0.05, -0.012, 0.03),
    rand = (k) => hash(instanceIndex.add(uint(k * 1009)));
  const speck = new THREE.SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  const wobble = vec3(
    sin(time.mul(0.43).add(rand(4).mul(60))),
    sin(time.mul(0.36).add(rand(5).mul(60))),
    sin(time.mul(0.31).add(rand(6).mul(60))),
  ).mul(0.22);
  const base = vec3(cameraPosition.x, 2.3, cameraPosition.z).sub(room.mul(0.5));
  const place = fract(vec3(rand(1), rand(2), rand(3)).mul(room).add(wind.mul(time)).add(wobble).sub(base).div(room))
    .mul(room)
    .add(base);
  const away = place.sub(cameraPosition).length();
  const inBeam = varying(
    texture(mask, through(place))
      .level(1)
      .r.mul(smoothstep(8, 4, away))
      .mul(smoothstep(0.6, 1.4, away))
      .mul(step(MARKET.x0, place.x)),
  );
  speck.positionNode = place;
  speck.scaleNode = vec2(rand(7).pow(4).mul(0.014).add(0.0045));
  speck.opacityNode = smoothstep(0.5, 0.08, uv().sub(0.5).length()).mul(inBeam);
  speck.colorNode = light.mul(0.9);
  const specks = new THREE.Sprite(speck);
  specks.count = COUNT;
  specks.frustumCulled = false;
  specks.renderOrder = 7;

  return {
    objects: [volume, specks],
    update(now, camera, weather) {
      light.value.setRGB(...now.sunColor).multiplyScalar(now.sunIntensity);
      strength.value =
        0.028 *
        Math.min(1, Math.max(0, (u.sunDir.value.y - 0.12) / 0.3)) *
        Math.min(1, Math.max(0, (now.sunIntensity - 1.5) / 3)) * // the moon is too weak to draw shafts
        (1 + weather.dust);
      const { x } = camera.position;
      volume.visible = strength.value > 0 && x > MASK.x0 - 60 && x < MASK.x1 + 60;
      specks.visible = volume.visible && x > MASK.x0 - 6 && x < MASK.x1 + 6;
    },
  };
}

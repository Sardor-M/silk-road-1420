import {
  builtinAOContext,
  cameraPosition,
  dot,
  float,
  max,
  mix,
  mx_noise_float,
  normalView,
  positionViewDirection,
  positionWorld,
  pow,
  smoothstep,
  vec3,
} from 'three/tsl';

const FRAMES = 4;

/**
 * Has everything drawn once, in the picture, its mirror and the shadows, before the place says it is ready. Otherwise
 * the graphics card builds each material at the moment it first comes into view, and the ride stands still for that.
 */
export function createWarmUp(ctx, water) {
  let frame = 0;
  const culled = [];
  return () => {
    if (frame > FRAMES) return;
    if (frame === 0) {
      ctx.scene.traverse((o) => {
        if (o.frustumCulled) culled.push(o);
      });
      for (const o of culled) o.frustumCulled = false;
      water.always(true);
    }
    if (frame === FRAMES) {
      for (const o of culled) o.frustumCulled = true;
      water.always(false);
    }
    frame++;
  };
}

/** The sky is no surface that could be shaded by things near it. */
export function clearSky(ctx) {
  for (const { material, renderOrder } of ctx.scene.children) {
    if (renderOrder !== -10 || !material) continue;
    material.contextNode = builtinAOContext(float(1));
    material.needsUpdate = true;
  }
}

/**
 * What the river and the low sun do to camels, only in this place: legs dark and shining as high as the water reaches,
 * and against the sun a dark shape with a thin burning rim.
 */
export function dressCamels(ctx, camels, sunStrength) {
  const u = ctx.sky.uniforms,
    done = new Set();
  const wet = smoothstep(0.24, 0.1, positionWorld.y.add(mx_noise_float(positionWorld.mul(9)).mul(0.05)));
  const away = positionWorld.sub(cameraPosition);
  const against = pow(max(dot(away.normalize(), u.sunDir), 0), 5).mul(smoothstep(4, 14, away.length()));
  const edge = pow(max(dot(normalView, positionViewDirection), 0).oneMinus(), 4.8);
  const rim = edge.mul(against).mul(smoothstep(0.7, 1.7, positionWorld.y));
  camels.traverse((o) => {
    const m = o.material;
    if (!m?.isMeshStandardNodeMaterial || !m.colorNode || done.has(m)) return;
    done.add(m);
    m.colorNode = m.colorNode.mul(mix(1, 0.42, wet)).mul(mix(1, 0.3, against));
    if (m.roughnessNode) m.roughnessNode = mix(m.roughnessNode, m.roughnessNode.mul(0.4), wet);
    m.emissiveNode = (m.emissiveNode ?? vec3(0)).add(u.sunColor.mul(sunStrength).mul(rim).mul(0.5));
    m.needsUpdate = true;
  });
}

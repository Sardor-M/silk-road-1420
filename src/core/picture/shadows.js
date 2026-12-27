import * as THREE from 'three/webgpu';
import {
  Fn,
  float,
  frameId,
  interleavedGradientNoise,
  ivec2,
  max,
  reference,
  renderGroup,
  screenCoordinate,
  texture,
  uniform,
  vec2,
  vogelDiskSample,
} from 'three/tsl';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';

/** Where one map hands over to the next, in metres from the eye. */
const SPLITS = { 2: [16], 3: [9, 40], 4: [7, 24, 70] };
/** A map is drawn again every so many frames. The two nearest take turns, so that every frame costs about the same. */
const EVERY = [2, 2, 3, 4];
/** Width of a half shadow per metre between the thing and its shadow. Twice the real sun, which reads better. */
const SPREAD = 0.018;
const LOOK = 4,
  TAPS = 14;

const facing = new THREE.Vector3();

/**
 * Shadows that are sharp where a thing touches the ground and soften with its height. A few taps find how far away the
 * caster is; that decides how widely the shadow is blurred.
 */
function softFilter(cotangent, texel, range) {
  return Fn(({ depthTexture, shadowCoord, shadow }) => {
    const size = reference('mapSize', 'vec2', shadow).setGroup(renderGroup),
      at = shadowCoord.xy;
    const turn = interleavedGradientNoise(screenCoordinate.xy.add(float(frameId.mod(16)).mul(5.588)))
      .mul(Math.PI * 2)
      .toVar();
    const reach = float(0.1).div(texel).clamp(2, 14).toVar();

    const gap = float(0).toVar(),
      found = float(0).toVar();
    for (let i = 0; i < LOOK; i++) {
      const spot = at.mul(size).add(vogelDiskSample(i, LOOK, turn).mul(reach));
      const depth = texture(depthTexture).load(ivec2(spot.clamp(vec2(0), size.sub(1)))).r;
      const above = shadowCoord.z.sub(depth).sub(reach.mul(texel).mul(cotangent).div(range)).toVar();
      const hit = above.greaterThan(0).select(1, 0);
      gap.addAssign(hit.mul(above));
      found.addAssign(hit);
    }
    const wide = gap.div(max(found, 1)).mul(range).mul(SPREAD).div(texel).clamp(0.75, 14).toVar();

    // a wide blur on level ground would find the ground itself, so the comparison backs off by the slope of the light
    const z = shadowCoord.z.sub(wide.sub(1).max(0).mul(texel).mul(cotangent).div(range)).toVar();
    let lit = float(0);
    for (let i = 0; i < TAPS; i++) {
      const spot = at.add(vogelDiskSample(i, TAPS, turn).mul(wide).div(size));
      lit = lit.add(texture(depthTexture, spot).compare(z));
    }
    return lit.div(TAPS);
  });
}

/** For pictures made of a single frame: the filter of three.js scatters its samples and would leave them visible. */
export const evenFilter = Fn(({ depthTexture, shadowCoord, shadow }) => {
  const size = reference('mapSize', 'vec2', shadow).setGroup(renderGroup);
  let lit = float(0);
  for (const y of [-1, 0, 1]) {
    for (const x of [-1, 0, 1]) lit = lit.add(texture(depthTexture, shadowCoord.xy.add(vec2(x, y).div(size))).compare(shadowCoord.z));
  }
  return lit.div(9);
});

/** The sun's shadow in several maps: the first covers a few metres finely, the last everything out to `reach`. */
export class SunShadow extends CSMShadowNode {
  constructor(light, { cascades, reach, soft, even }) {
    const split = (n, near, far, out) => out.push(...SPLITS[n].map((d) => d / far), 1);
    super(light, { cascades, maxFar: reach, mode: 'custom', lightMargin: 120, customSplitsCallback: split });
    this.fade = true;
    Object.assign(this, { soft, even });
    this.cotangent = uniform(1);
    this.frame = 0;
    this.frameId = -1;
    this.drawnFrom = [];
  }

  _init(builder) {
    super._init(builder);
    this.lights.forEach(({ shadow }, i) => {
      const { left, right, near, far } = shadow.camera,
        texel = (right - left) / shadow.mapSize.width;
      shadow.bias = -0.012 / (far - near);
      shadow.normalBias = texel * 2;
      shadow.radius = 1.2;
      if (this.soft && i < 2) shadow.filterNode = softFilter(this.cotangent, texel, far - near);
      else if (this.even) shadow.filterNode = evenFilter;
      shadow.autoUpdate = false;
      this.drawnFrom.push(new THREE.Vector4(0, 0, 0, -9));
    });
  }

  updateBefore(frame) {
    if (frame.frameId === this.frameId) return; // three.js asks once for every pass
    this.frameId = frame.frameId;
    super.updateBefore(frame);
    this.frame++;
    const { camera, light } = this;
    facing.subVectors(light.position, light.target.position).normalize();
    this.cotangent.value = Math.min(9, Math.hypot(facing.x, facing.z) / Math.max(facing.y, 0.05));
    camera.getWorldDirection(facing);
    this.lights.forEach(({ shadow }, i) => {
      const from = this.drawnFrom[i],
        turned = from.x * facing.x + from.y * facing.y + from.z * facing.z < 0.995;
      if (!turned && this.frame % EVERY[i] !== i % EVERY[i]) return;
      from.set(facing.x, facing.y, facing.z, this.frame);
      shadow.needsUpdate = true;
    });
  }
}

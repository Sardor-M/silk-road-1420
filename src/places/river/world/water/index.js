import * as THREE from 'three/webgpu';
import { context, reflector, uniform, uniformArray } from 'three/tsl';
import { waterNear } from '../plan.js';
import { createSurface } from './surface.js';

const RINGS = 28;
/** Metres from the water, and height of the eye, beyond which nobody sees a mirrored picture. */
const MIRROR_REACH = 60,
  HIGH_UP = 5;
/** Share of the screen's pixels in the mirrored picture, by quality.detail. The ripples hide the rest. */
const SHARE = [0.26, 0.32, 0.36];
const plain = context();

/**
 * The river: silty water that shows its bed only at the edges, mirrors the scene, and slides along with
 * smooth and ruffled lanes. The mirror is a second, smaller picture of the scene taken from below.
 */
export function createWater({ ctx, geometry, ripples, air }) {
  const mirror = reflector({ resolutionScale: SHARE[ctx.quality.detail], bounces: false });
  mirror.target.rotateX(-Math.PI / 2);
  const rings = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0)),
    now = uniform(0),
    sunStrength = uniform(1);
  const surface = createSurface({
    mirror,
    ripples,
    air,
    now,
    sunStrength,
    rings: uniformArray(rings),
    sky: ctx.sky.uniforms,
    close: ctx.quality.detail > 0,
  });

  const material = new THREE.MeshBasicNodeMaterial({
    name: 'river water',
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  material.outputNode = surface;
  const mesh = new THREE.Mesh(geometry, material);
  Object.assign(mesh, { name: 'river', renderOrder: 2, frustumCulled: false });
  mesh.add(mirror.target);

  let forced = false;
  const swaps = [],
    unseen = [],
    base = mirror.reflector,
    draw = base.updateBefore.bind(base);
  const inSight = ({ x, y, z }) => y > HIGH_UP || Math.abs(waterNear(x, z).x - x) < MIRROR_REACH;
  base.updateBefore = (frame) => {
    if (!forced && !inSight(ctx.camera.position)) return undefined;
    // the picture's own contact shadows belong to the eye above the water and would show here as dark smudges
    const { renderer } = frame,
      outer = renderer.contextNode,
      hidden = unseen.filter((o) => o.visible);
    renderer.contextNode = plain;
    for (const s of swaps) s.hide();
    for (const o of hidden) o.visible = false;
    const result = draw(frame);
    for (const s of swaps) s.show();
    for (const o of hidden) o.visible = true;
    renderer.contextNode = outer;
    return result;
  };

  let next = 0;
  return {
    object: mesh,
    /** Things that are drawn differently in the mirror: { hide(), show() }. */
    swaps,
    /** Objects too small or too faint for the mirror. */
    unseen,
    /** Draws the mirror even where nobody can see the water. */
    always(on) {
      forced = on;
    },
    ring(x, z, strength = 1) {
      rings[next].set(x, z, now.value, strength);
      next = (next + 1) % RINGS;
    },
    update(t) {
      now.value = t;
      sunStrength.value = ctx.sky.values.sunIntensity;
    },
  };
}

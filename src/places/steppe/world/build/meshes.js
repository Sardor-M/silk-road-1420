import * as THREE from 'three/webgpu';
import { setFineness } from '../../../../world/bazaar/kit/shapes.js';
import { SteppeSite } from './site.js';

/** Metres from a place at which its small goods are drawn simply, and at which they are not drawn. */
const SIMPLE = [9, 13, 18],
  GONE = [45, 60, 80];

/**
 * Builds the places twice, in full and simplified, and shows of each what its distance asks for.
 * builders: [{ name, x, z, build(site) }]
 */
export function buildPlaces(ctx, heightAt, materials, builders) {
  const object = new THREE.Group(),
    { detail } = ctx.quality,
    swaps = [];
  const site = new SteppeSite(heightAt),
    plain = new SteppeSite(heightAt);
  const results = Object.fromEntries(builders.map(({ name, build }) => [name, build(site)]));
  setFineness(0.45);
  for (const { build } of builders) build(plain);
  setFineness(1);

  function mesh(batch, material, cast = true) {
    if (!batch?.v) return null;
    const m = new THREE.Mesh(batch.geometry(), material);
    m.castShadow = cast;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    object.add(m);
    return m;
  }
  for (const { name, x, z } of builders) {
    const chunk = site.chunks.get(name),
      far = plain.chunks.get(name);
    swaps.push({ x, z, end: Infinity, fine: mesh(chunk.solid, materials.solid), plain: mesh(far.solid, materials.solid) });
    mesh(chunk.cloth, materials.cloth);
    const goods = {
      fine: mesh(site.goods.get(name), materials.solid),
      plain: mesh(plain.goods.get(name), materials.solid, false),
    };
    swaps.push({ x, z, end: GONE[detail], ...goods });
  }

  function update() {
    const eye = ctx.camera.position;
    for (const { x, z, end, fine, plain: simple } of swaps) {
      const away = Math.hypot(eye.x - x, eye.z - z),
        near = away < SIMPLE[detail];
      if (fine) fine.visible = near;
      if (simple) simple.visible = !near && away < end;
    }
  }
  return { object, results, colliders: site.colliders, update };
}

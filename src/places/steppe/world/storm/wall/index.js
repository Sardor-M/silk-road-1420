import * as THREE from 'three/webgpu';
import { loadBillow } from './noise.js';
import { createVolume } from './volume.js';

/** Size of the small picture and number of steps, by quality.detail. */
const LEVELS = [
  { scale: 0.3, steps: 34, lightSteps: 2 },
  { scale: 0.42, steps: 48, lightSteps: 3 },
  { scale: 0.45, steps: 52, lightSteps: 3 },
];

/** The wall of dust: it stands before the rider, or moves away behind once it has passed. */
export async function createWall(ctx, front) {
  const billow = await loadBillow(ctx.assets),
    volume = createVolume(ctx, billow, front, LEVELS[ctx.quality.detail]);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), volume.material);
  sheet.frustumCulled = false;
  sheet.renderOrder = 2;

  const ahead = new THREE.Vector3();

  function update() {
    ctx.camera.getWorldDirection(ahead);
    const { x: ix, y: iz } = front.into.value,
      behind = ahead.x * ix + ahead.z * iz < -0.62;
    sheet.visible = front.rolling && !behind;
    if (!sheet.visible) return;
    const { x, z } = ctx.camera.position,
      into = front.into.value;
    // the picture is laid on an upright sheet where the front meets the ground
    const reach = Math.max(26, Math.min(front.distance.value, 9000));
    sheet.position.set(x + into.x * reach, 0, z + into.y * reach);
    sheet.rotation.y = Math.atan2(into.x, into.y);
    sheet.scale.set(60000, 30000, 1);
    sheet.updateMatrixWorld();
    volume.render();
  }
  return { object: sheet, update };
}

/**
 * Shows single parts of the nature kit in daylight, with the site's own sky and picture. On the dev server:
 *   /tools/nature/lab.html?show=trees&cam=0,1.6,12,0,4,0&quality=high
 */
import * as THREE from 'three/webgpu';
import { params } from '../../src/core/params.js';
import { createRenderer } from '../../src/core/renderer.js';
import { QUALITY, pickQuality } from '../../src/core/quality.js';
import { createLamps } from '../../src/core/lamps.js';
import { createAssets } from '../../src/core/assets.js';
import { createEvents } from '../../src/core/events.js';
import { createPicture } from '../../src/core/picture/index.js';
import { createSky } from '../../src/sky/index.js';
import { createNature } from '../../src/nature/index.js';
import { SAMPLES } from './samples.js';

const asked = new URLSearchParams(location.search);

async function start() {
  const { renderer, isWebGPU, gpu } = await createRenderer(document.getElementById('view'), params);
  const qualityName = pickQuality(params.quality, { isWebGPU, gpu }),
    quality = QUALITY[qualityName];
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(params.fov, innerWidth / innerHeight, 0.05, 12000);
  camera.position.fromArray(params.cam ?? [0, 1.6, 12]);
  camera.lookAt(new THREE.Vector3().fromArray(params.cam ?? [0, 0, 0, 0, 2, 0], 3));
  scene.add(camera);
  const ctx = {
    THREE,
    renderer,
    scene,
    camera,
    params,
    quality,
    qualityName,
    isWebGPU,
    events: createEvents(),
    assets: createAssets({}),
    lamps: createLamps(scene, { isWebGPU }),
    modules: {},
    heightAt: () => 0,
    player: null,
  };
  ctx.sky = createSky(ctx);
  ctx.sky.setTime(params.time || 'day', { instant: true });
  const nature = await createNature(ctx);
  const show = asked.get('show') ?? 'trees',
    sample = Object.hasOwn(SAMPLES, show) ? SAMPLES[show] : SAMPLES.trees;
  if (typeof sample === 'function') await sample(ctx, nature);

  const picture = createPicture(ctx),
    stats = { fps: 0 };
  renderer.setSize(innerWidth, innerHeight, false);
  picture.setScale(1);
  let last = performance.now(),
    frames = 0,
    since = last;
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    camera.updateMatrixWorld();
    ctx.sky.update(dt);
    nature.update(dt);
    picture.render();
    window.__frames = ++frames;
    if (now - since > 1000) {
      stats.fps = Math.round(((frames - (stats.at ?? 0)) * 1000) / (now - since));
      stats.at = frames;
      since = now;
    }
    if (frames === 30) window.__ready = true;
  });
  window.__app = { renderer, ctx, stats, nature };
}

start().catch((error) => {
  console.error(error);
  document.body.dataset.failed = error.message;
});

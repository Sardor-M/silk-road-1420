import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { createDome } from './dome.js';
import { createStars } from './stars.js';
import { createMeteor } from './meteor.js';
import { createFigures } from './figures.js';
import { createMoon } from './moon.js';

/** How many stars beyond the 240 bright ones, by quality.detail. */
const FAINT = [26000, 65000, 130000];

/** The night sky of the inn. It covers the shared sky at night and thins out toward dawn and dusk. */
export async function createHeavens(ctx) {
  const shown = uniform(0),
    pixel = uniform(0.001),
    object = new THREE.Group(),
    size = new THREE.Vector2();
  object.name = 'heavens';
  const map = await ctx.assets.texture(`${import.meta.env.BASE_URL}textures/inn/milkyway.webp`);
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 1;
  map.needsUpdate = true;
  const stars = await createStars({ faint: FAINT[ctx.quality.detail ?? 2], shown, pixel });
  const meteor = createMeteor(),
    figures = createFigures(pixel);
  object.add(createDome(map, shown), stars, createMoon(shown), meteor.mesh, figures.object);

  function update(dt) {
    shown.value = ctx.sky.values.stars;
    object.visible = shown.value > 0.03;
    object.position.copy(ctx.camera.position);
    const rows = ctx.renderer.getDrawingBufferSize(size).y;
    const angle = (2 * Math.tan((ctx.camera.fov * Math.PI) / 360)) / rows;
    // on a small picture stars must be small too
    pixel.value = angle * Math.min(1.5, Math.max(0.68, rows / 1100));
    meteor.setPixel(pixel.value);
    meteor.update(dt, ctx.camera, shown.value);
    figures.update(dt, ctx.camera);
  }
  return { object, update, meteor, figures };
}

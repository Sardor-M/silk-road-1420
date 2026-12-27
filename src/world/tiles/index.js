import { loadCloseUps } from '../../surfaces/textures.js';
import { CATALOG } from './catalog.js';
import { createTileMaterial } from './material.js';

const FOLDER = 'textures/tiles/';

/** Half-size copy for phones and WebGL: the full set takes about 430 MB of graphics memory, this a quarter. */
function shrink(texture) {
  const { width, height } = texture.image,
    canvas = document.createElement('canvas');
  canvas.width = width >> 1;
  canvas.height = height >> 1;
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(texture.image, 0, 0, canvas.width, canvas.height);
  texture.image = canvas;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Tile and brick materials, drawn by tools/tiles/bake.mjs.
 *   material(name)  shared material. Tiling surfaces take UVs in metres, panels take UVs 0..1.
 *   size(name)      { w, h } in metres: one repeat of a tiling surface, or the intended size of a panel.
 */
export async function create(ctx) {
  const url = (file) => `${import.meta.env.BASE_URL}${FOLDER}${file}.webp`;
  const fit = (texture) => (ctx.quality.detail === 0 ? shrink(texture) : texture);
  const [slow, closeUps] = await Promise.all([
    ctx.assets.texture(url('macro'), { kind: 'data' }),
    ctx.quality.detail > 0 ? loadCloseUps({ detail: ctx.quality.detail }) : null,
  ]);
  const entries = await Promise.all(
    Object.entries(CATALOG).map(async ([name, spec]) => {
      const [color, normal, orm] = await Promise.all([
        ctx.assets.texture(url(`${name}.color`)),
        ctx.assets.texture(url(`${name}.normal`), { kind: 'data' }),
        ctx.assets.texture(url(`${name}.orm`), { kind: 'data' }),
      ]);
      return [name, createTileMaterial(name, spec, { color: fit(color), normal: fit(normal), orm: fit(orm), slow, closeUps })];
    }),
  );
  const materials = new Map(entries);
  const find = (name) => {
    if (!CATALOG[name]) throw new Error(`tiles: no surface called "${name}"`);
    return name;
  };

  const tiles = {
    names: Object.keys(CATALOG),
    size: (name) => {
      const { w, h } = CATALOG[find(name)];
      return { w, h };
    },
    material: (name) => materials.get(find(name)),
  };
  if (ctx.params.only?.length === 1 && ctx.params.only[0] === 'tiles') {
    const [{ createTestWall }, { createSamples }] = await Promise.all([import('./testWall.js'), import('../../surfaces/samples.js')]);
    tiles.object = createTestWall(tiles).add(await createSamples(ctx));
  }
  return tiles;
}

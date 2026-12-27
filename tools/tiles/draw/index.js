import { CATALOG } from '/src/world/tiles/catalog.js';
import { girihStars } from './girih.js';
import * as bannai from './bannai.js';
import * as borders from './borders.js';
import * as masonry from './masonry.js';
import * as wood from './wood.js';

/** Texture size in pixels, and the drawing. */
const RECIPES = {
  brick_plain: [[1024, 1024], masonry.brickPlain],
  brick_roof: [[1024, 1024], masonry.brickRoof],
  bannai_lozenge: [[1280, 2048], bannai.lozenge],
  bannai_diagonal: [[1536, 1536], bannai.diagonal],
  bannai_net: [[1536, 1536], bannai.net],
  girih_stars: [[2048, 2048], girihStars],
  strap_border: [[768, 2048], borders.strapBorder],
  mosaic_border: [[512, 1024], borders.mosaicBorder],
  kufic_band: [[2048, 1024], borders.kuficBand],
  inscription_band: [[2048, 512], borders.inscription],
  turquoise_glaze: [[1024, 1024], masonry.turquoiseGlaze],
  muqarnas: [[1024, 1024], masonry.muqarnas],
  rope_brick: [[768, 768], bannai.rope],
  marble: [[1024, 512], masonry.marble],
  paving: [[1024, 1024], masonry.paving],
  wood_carved: [[1024, 1024], wood.woodCarved],
  lattice: [[768, 768], masonry.lattice],
  plaster: [[768, 768], masonry.plaster],
  panel_star: [[1024, 2048], bannai.panelStar],
  panel_lozenge: [[1024, 2048], bannai.panelLozenge],
  panel_maze: [[1024, 2048], bannai.panelMaze],
  spandrel_small: [[2048, 1228], masonry.spandrelSmall],
  door: [[1024, 1654], wood.door],
};

export async function draw(name) {
  const [px, recipe] = RECIPES[name];
  const { w, h } = CATALOG[name];
  const slab = await recipe({ px, metres: [w, h], name });
  return slab.export();
}

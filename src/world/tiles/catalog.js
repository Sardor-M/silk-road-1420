/**
 * Every surface the tiles module offers.
 *   kind 'tiling': mesh UVs are in metres, the texture repeats every w x h metres.
 *   kind 'panel' : mesh UVs run 0..1 over one panel whose intended size is w x h metres.
 * Optional: `macro` strength of slow tone changes, `dust` at the foot of walls, `cutout` for pierced screens,
 * `grain` the close-up of the unglazed parts (src/surfaces/grains.js; brick by default).
 */
export const CATALOG = {
  brick_plain: { kind: 'tiling', w: 2.16, h: 2.16 },
  brick_roof: { kind: 'tiling', w: 2.4, h: 2.4, macro: 1.5 },
  bannai_lozenge: { kind: 'tiling', w: 3.24, h: 6.48 },
  bannai_diagonal: { kind: 'tiling', w: 3.36, h: 3.36 },
  bannai_net: { kind: 'tiling', w: 4.32, h: 4.32 },
  girih_stars: { kind: 'tiling', w: 4.1, h: 4.1 },
  strap_border: { kind: 'tiling', w: 1.0, h: 2.7 },
  mosaic_border: { kind: 'tiling', w: 0.5, h: 1.0 },
  kufic_band: { kind: 'tiling', w: 4.4, h: 2.2 },
  inscription_band: { kind: 'tiling', w: 5.2, h: 1.3 },
  turquoise_glaze: { kind: 'tiling', w: 1.2, h: 1.2 },
  muqarnas: { kind: 'tiling', w: 0.8, h: 0.8 },
  rope_brick: { kind: 'tiling', w: 1.08, h: 1.08 },
  marble: { kind: 'tiling', w: 3.2, h: 1.6, grain: 'ware' },
  paving: { kind: 'tiling', w: 2.4, h: 2.4 },
  wood_carved: { kind: 'tiling', w: 0.8, h: 0.8, macro: 0.4, dust: 0.4, grain: 'wood' },
  lattice: { kind: 'tiling', w: 0.8, h: 0.8, cutout: true, grain: 'wood' },
  plaster: { kind: 'tiling', w: 2.4, h: 2.4, grain: 'ware' },
  panel_star: { kind: 'panel', w: 3, h: 7 },
  panel_lozenge: { kind: 'panel', w: 3, h: 7 },
  panel_maze: { kind: 'panel', w: 3, h: 7 },
  spandrel_small: { kind: 'panel', w: 5, h: 3 },
  door: { kind: 'panel', w: 2.6, h: 4.2, macro: 0.4, dust: 0.4, grain: 'wood' },
};

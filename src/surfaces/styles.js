/** Looks made from a layer, a dye and a gloss, for things that need no picture of their own. Change the tint freely. */
export const STYLES = {
  felt: { layer: 'powder', tint: 0xb9a78c },
  leather: { layer: 'clay', tint: 0x7a4a2c, rough: 0.72 },
  rope: { layer: 'wicker', tint: 0xf2e2c0 },
  paintedWood: { layer: 'planks', tint: 0x6fb3a6 },
  iron: { layer: 'hammered', tint: 0x54483c, metal: 1, rough: 1.7 },
  brass: { layer: 'hammered', tint: 0xd8a860, metal: 1 },
  freshPlaster: { layer: 'mud', tint: 0xfff2e2, care: 1 },
};

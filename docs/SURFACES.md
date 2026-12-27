# Surfaces

Everything a visitor can walk up to is made of the layers, styles, marks and tiles below. All of it is painted by arithmetic in
`tools/surfaces/` and `tools/tiles/`; there are no photographs.

![Every material from about one metre](surfaces.jpg)

See them live at `?place=samarkand&only=tiles`. `node tools/surfaces/portraits.mjs` takes the sheet above again.

## Using a layer
A style names a layer and colours it. The kit in `src/world/bazaar/kit` writes it into the mesh.

    k.solid(mudBox(4, 3, 0.5), { layer: 'mud', care: 0.3 }, x, y, z);
    k.solid(box(1.2, 0.05, 0.3), { layer: 'planks', tint: 0xe6d0b4 }, x, y, z);

- `tint` dyes the layer. Powder, clay, cloth and metal are painted pale so that they take any colour.
- `rough` multiplies the layer's gloss. On `clay`, `porcelain` and other ware, below 0.5 means glazed: fine cracks and reflections.
- `metal: 1` with `hammered` makes copper, brass or iron, and `engraved` is the same metal with a drawn band. `goods/metalware.js`
  has ewers, trays, bowls and candle stands. They mirror a simple model of the street (`reflection.js`): dark shops, bright
  awnings, sky. Give `createMaterials` the `centre` of the street if there is one; otherwise the model goes along with the thing.
- `planks` holds eight boards. `plank()` and `planks()` in `kit/joinery.js` cut every piece out of one of them and put rings
  (`endgrain`) on its ends; `log()` and `joists()` do the same for round wood. The shader bleaches wood in the open air and
  darkens it indoors.
- `care` (mud only): 0 is an old wall with bricks showing, 1 is freshly plastered. Inside shops walls are well kept by themselves.
- `STYLES` in `src/surfaces/styles.js` holds felt, leather, rope, painted wood, iron, brass and fresh plaster.
- Fired brick, marble and paving are tiles: `ctx.modules.tiles.material('brick_plain')`.

What the shader adds from the world position, so no wall repeats another: fallen plaster with mud brick behind it, cracks, repairs
in another tone, rain runs, damp and salt at the foot. Walls need UVs in metres with v upward; `box` and `mudBox` have them.

**Corners.** `box` and `mudBox` also write `rim`, the place on the face. With it the shader rounds and wears every edge. Other
shapes stay as they are; a new flat shape can return `rim` too (see `Batch`).

**Load less.** `loadLayers({ detail, only: ['mud', 'planks', 'clay'] })` skips all other layers. A layer that is missing from `only`
shows the first one instead, so look once. Leave `only` out if you read `layers.colour` by index yourself.

## Marks and fittings

    const marks = await createDecals([{ kind: 'soot', x, y, z, face: heading, warp: 0.05 }], { lit: materials.inStreet });
    tetherRing(k, x, 1.2, z);

Kinds: soot, stain, moss, scrape, hand, tally, star (a mason's chalk drawing), crack. All marks of a place are one draw call. Set
`warp` to the warp of the wall below (`wall()` uses 0.05), and `face: 'up'` for floors. No posters: it is 1420.

## The bazaar's floor
`street/floor.js` lies 8 mm above the terrain between the shops and uses the landscape's ground material. Its `zone` attribute
holds dust, traffic, brick and damp; `WET` and `PAVED` list the puddles and the brick patches. `street/spills.js` scatters straw,
dung, grain and what each trade drops. It has its own random numbers, because the baked light depends on the order of the others.
`lightInStreet(material, { wet })` gives any material the light of the street, and `wet` lets smooth parts mirror it.

## Cost
| Part | Download | Graphics memory (high) | Textures in a material |
|---|---|---|---|
| 25 layers from 24 pictures | 6.3 MB; about 0.2 MB each, the two carpets 0.9 MB each | 8 MB each | 2 |
| Close-up grain and wear | 2.7 MB, shared by all places | 54 MB | 2 |
| Marks | 0.07 MB | 11 MB | 1, own material |
| Tiles | as before | as before | 4, plus grain and wear |

Frame time at 3440x1936 pixels on an M4 Pro, layers alone against layers with close-ups: 7.1 and 7.0 ms in Samarkand's street, so
the difference is below what can be measured. Loading takes about 0.3 s longer. `medium` uses half-size pictures. `low` and WebGL draw
the layers alone: no fallen plaster, no worn corners.

## Changing a picture
`node tools/surfaces/bake.mjs mud` paints one layer, grain, `wear` or `marks` again; without a name it paints all of them in under a
minute. Repainted layers keep the average colour of the old ones (`balance`), so tints elsewhere stay right. Relief, gloss and
grain are numbers in `src/world/bazaar/layers.js` and `src/surfaces/grains.js` and need no baking.

# Nature kit

Trees, vines, ground cover, animals, ground and water for every place. Code in `src/nature/`, pictures in
`public/textures/nature/`, animals in `public/models/nature-animals.bin`. `src/places/tashkent/world/nature.js` is a full example.

```js
const nature = await createNature(ctx, { light, haze });   // both optional; light = node, 0..1, how much sky a point sees
scene.add(nature.trees(list).object, nature.cover(list).object, nature.vines(plans).object, (await nature.animals(plan)).object);
nature.update(dt);                                         // once a frame, before drawing
```

**Trees** `{ kind, x, z, y, height?, turn?, variant?, tint? }`. Kinds: elm, mulberry, poplar, willow, apricot, plane, juniper, saxaul,
sallow (a shrubby willow). Every kind has three shapes, and each tree differs in width, lean and colour; some have a bare side or few
leaves. The result has `colliders`, `shown` (false while hidden behind something large) and `fullness` (0..1, the share of leaves; the
branches stay, so 0.5 looks like late autumn; change it slowly).

Near by, a crown is thousands of small sprays; further off it is boughs, crossed cards painted with leaves of the same size. The two melt
into each other, and shadows use only the boughs. `src/nature/plants/detail.js` holds the distances.

**Vines** a list of `{ roof: four [x, z], height: (x, z) => y, stems: [[x, z, y]], leaves?, grapes?, hang?, seed? }`. Give all vines of a place in one call: the far ones share a draw.

**Cover** `{ kind, x, z, y, size?, turn?, tint? }`. Kinds: grass, dryGrass, tussock, herbs, camelThorn, wormwood, featherGrass, reeds, leaves, straw,
pebbles, stones, dung, clods. Leave out what would grow through a bridge or a step; the ground of the traditional games is kept clear by itself. Lists may be long: only what is near is drawn, at most 1400 of each shape.

**Animals** one plan with lists, all optional; `heightAt` is needed on uneven ground. At most 160 animals in a place.

| List | Entry | Behaviour |
| --- | --- | --- |
| `flocks` | `{ kind, x, z, r, count, tame?, free? }` | pigeon, sparrow, myna, hoopoe, stork, hen, rooster: walk, peck, fly up, land |
| `fliers` | `{ kind, x, y, z, r, count }` | swallow, stork: stay in the air |
| `beasts` | `{ kind, x, z, r, count?, heading?, doing?, size?, bright?, free? }` | sheep, goat, donkey, dog, cat; `doing`: roam, stand, graze, sit, lie |
| `lizards`, `dragonflies` | `{ x, z, r, count }`, dragonflies also `y` | dart, hover |
| `flies` | `{ x, y, z, r, count }` | circle in the light |

`free(x, z)` returns false where they must not step. Goats and donkeys cannot sit, donkeys cannot lie.

**Ground** `createGroundMaterial(tex, sky, { green })` from `src/world/landscape/groundMaterial.js`, with
`tex = await loadGroundTextures(ctx.assets, ctx.quality.detail)`. Corner data: `zone` = drifted dust, traffic, brick, damp (puddles from
0.84); `trackA`, `trackB` = distance beside and along cart tracks; `green` = grass, 0..1. It uses 6 textures of its own.

**Drifts** `driftGeometry([{ points, side, wide?, high? }], heightAt)` makes dust against walls, for the ground material.

**Water** `streamGeometry(lines, { width, level })` with `createStreamMaterial(tex.tiles, { speed, silt, calm, light })`. For a pond use any
flat mesh and `speed: 0`. It is for ditches and ponds; the great river and the falls in the pass need their own.

## Costs

Tashkent at quality `high`. Each part is the difference between the picture with and without it, with all passes and shadows:

| Part | Lane | Square | Road between poplars | Files |
| --- | --- | --- | --- | --- |
| Cover | 0.7 M, 23 draws | 0.2 M, 15 draws | 0.9 M, 30 draws | |
| Animals | 0.2 M, 44 draws | 0.4 M, 24 draws | 0.1 M, 12 draws | 1.4 MB |
| Vines | 0.3 M, 28 draws | 0.2 M, 14 draws | 0.2 M, 5 draws | |

Trees, measured the same way, median of the graphics time:

| View | Trees | Whole picture |
| --- | --- | --- |
| Tashkent, square | 0.9 M, 49 draws, 1.5 ms | 4.3 M, 264 draws |
| River, bank | 0.15 M, 20 draws, 0.6 ms | 3.3 M, 182 draws |
| Gorge, basin | 0.05 M, 10 draws, 0.4 ms | 3.5 M, 248 draws |

The plant pictures are 2.9 MB, the ground pictures another 3.6 MB. All files are shared by the places and loaded once. The times come
from a busy machine, with the trees switched on and off in turn; differences below about 0.5 ms are noise.

Most of the time goes with the number of draws, so budget by kinds rather than by copies:

- a tree species takes up to three draws per step of distance in view, and one per shadow map;
- a kind of cover takes two draws, and one per shadow map if it is taller than 10 cm;
- a kind of animal takes two to six draws, and one in each of the two nearer shadow maps;
- a vine near by takes two draws and one per shadow map.

Fur is drawn on at most five animals of a kind, and only at `high` and `film`. Hair marked as wool
(roughness 1 in `beasts.py`) stands in round curls instead of lying along the body.

## Changing it

`/tools/nature/lab.html?show=trees|cover|vine|ground|animals&cam=x,y,z,tx,ty,tz&quality=high` shows single parts on the dev server;
`show=shapes&kind=willow` puts the three shapes of a tree side by side at three distances.
`foliage.py` and `surfaces.py` paint the pictures, `encode.mjs` packs them, `animals.py` builds the animals; each
says how to run it.

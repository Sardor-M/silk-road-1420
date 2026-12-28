# How the project is built

A camel ride from Tashkent to Samarkand in 1420, in the browser. No framework: three.js draws, Vite builds, everything else is plain JavaScript. This page explains the parts and the rules that hold everywhere. [JOURNEY.md](JOURNEY.md) says how a place is made.

## From the address to the saddle
1. `index.html` asks for one small script, `src/start.js`. It shows the caravan by night or the map from the sky (`src/atlas/`), so something moves on the screen at once.
2. When a place is chosen, `src/start.js` loads `src/main.js`. This starts the renderer, loads the modules of the place and the shared ones, and draws.
3. The opening or the map covers the scene while the first frames build every shader. Then `ready` is sent and the flight down begins.
4. Riding out of a place opens the next one as a new page. That frees all of its memory.
5. On the guided tour one page stays from the first place to the last (`src/atlas/tour.js`). It holds the map and the line with the six stops, and each place runs in a frame below them (`src/atlas/guest.js`). While the map flies along the road in its own thread, the old frame is removed and the next one is built, so there are never two places in memory. Code inside a place must use `page` from `src/core/params.js` for the address, not `location`.

Once the graphics chip has them, the page gives back its own copy of large pictures from files (marked with `keepStill` from `src/core/copies.js`) and of shapes. Mark only what never changes. An attribute that changes must have the usage `DynamicDrawUsage`; positions and indices always stay. `node tools/hour.mjs` checks this in every place.

Every file is asked for up to three times (`src/core/download.js`). If one still does not arrive, or if the browser has neither WebGPU nor WebGL 2, `src/ui/failed.js` says so and offers to try again.

## Coordinates
Metres. +X is north, +Y up, +Z east. Heading 0 looks toward +Z, `Math.PI` toward -Z. Each place keeps its shared positions in one `layout.js`.

## Modules
A module is a folder or file that exports one function:

```js
export async function create(ctx) {
  return {
    object,         // THREE.Object3D, added to the scene for you
    colliders,      // optional, see src/ride/collision.js
    heightAt(x, z), // optional, only the module that owns the ground
    update(dt, t),  // optional, called for every frame
  };
}
```

What it returns is also found in `ctx.modules.<name>`. Modules do not import each other's state; they meet in `ctx`:

| Field | What it is |
|---|---|
| `place`, `layout`, `local` | the place, its positions, and its module with `spots`, `paths` and `light` |
| `scene`, `camera`, `renderer`, `isWebGPU` | three.js |
| `quality`, `qualityName`, `params` | detail level (`src/core/quality.js`) and switches from the address (`src/core/params.js`) |
| `assets` | `texture(url, { kind, repeat })` and `gltf(url)`, cached, with progress |
| `sky`, `lamps` | hour, weather and light; `lamps.add(position, { color, intensity, range, flicker })` |
| `collision`, `heightAt(x, z)` | where one can go |
| `player`, `rider`, `input` | `player` is whoever moves now, on foot or riding; `rider.state` is always the camel |
| `explore`, `carpet` | things to touch, and the flying carpet |
| `game` | the jobs, loaded last; not in the tour |
| `events` | a small bus, see below |

| Folder | What is in it |
|---|---|
| `src/core/` | renderer, picture, quality, loading, lamps |
| `src/sky/` | sun, moon, sky colours, fog and weather for every hour |
| `src/places/<name>/` | the six places |
| `src/world/` | the buildings, tiles, bazaar and land of Samarkand, and the building kit that all places use |
| `src/surfaces/` | close-up detail, weathering and marks on walls, see [SURFACES.md](SURFACES.md) |
| `src/nature/` | plants, ground cover and animals, see [NATURE.md](NATURE.md) |
| `src/actors/` | camels and people, see [PEOPLE.md](PEOPLE.md) |
| `src/game/` | jobs, trade, traditional games, guard, journal and small map ([GAME.md](GAME.md)) |
| `src/ride/`, `src/explore/`, `src/carpet/` | riding, going on foot and touching things ([EXPLORE.md](EXPLORE.md)), flying ([CARPET.md](CARPET.md)) |
| `src/finds/` | small hidden scenes |
| `src/atlas/` | the map from the sky, the flights and the guided tour |
| `src/audio/` | every sound, made while the page runs, and the recorded voices, see [SOUND.md](SOUND.md) |
| `src/ui/` | opening, menus, hints, painted map, all words in English and Uzbek |

Events: `progress {done, total}`, `loaded name`, `ready`, `ride`, `time {name, label, lamps}`, `view 'saddle' | 'behind'`, `action name`, `find {id, title, text, count, total}`, `step {x, z, speed, foot?}`, `sound at {name, at, level, rate}`, `caption {title, text} | null`, `guide text | null` from the guided flight, `hint name`, `touched {id}`, `reading`, `bell`, `voice {at, voice, text, heat}`, `ending`, `leave {from, to}`, and `clouds` before the page is left.

## Drawing
- Import from `three/webgpu` and `three/tsl`. Materials are node materials; there is no GLSL.
- Everything must also work with `?webgl`, the WebGL 2 fallback, even if plainer.
- **Textures per material:** aim for 8, never more than 10. Shadows, reflections and contact shade come on top, and WebGPU promises only 16. Put layers into one array texture or pack channels.
- **Everything that moves must tell where it was a frame ago,** or it smears, because pictures are gathered over several frames. Moving, skinned and instanced objects do so by themselves, and so do vertices moved with TSL `time`. With a clock of your own, set `positionPrevious` in the same `Fn` when `builder.needsPreviousData()` is true.
- Moving solid things are opaque or alpha-tested. Transparent materials report no motion, so keep them for smoke, water, dust and glows.
- Pixels cost more than triangles. Bake noise into textures for large surfaces.
- Leaves cost most in the shadow maps. Let only near or simpler shapes cast shadows.
- `onBeforeRender` runs for several cameras: the eye, shadows and mirrors.
- `src/core/picture/pace.js` changes how many pixels are drawn to keep the ride smooth. Leave pixel ratio, exposure and tone mapping to it and to the sky.

## Budgets
At `high`, on a laptop with an M4 Pro: 60 frames a second at 1600 x 900, about 600 draw calls and 6 million triangles with shadows, at most 140 lamps. Merge or instance whatever repeats.

`public/` holds about 95 MB, and a first visit to one place downloads 22 to 34 MB of it. Textures are WebP; models are GLB or packed binary files. Add at most 12 MB for a new place.

## What belongs in 1420
- Every model, texture and sound is made by the scripts in `tools/` (many need Blender 5.2, see [CONTRIBUTING.md](../CONTRIBUTING.md)) or in code. Only the map of today uses outside data, see [THIRD_PARTY.md](../THIRD_PARTY.md).
- No tomatoes, potatoes, maize, chillies, tobacco, sunflowers, prickly pears, tea or samovars. The Sher-Dor and Tilya-Kori madrasas did not exist yet.
- Light comes from cloth lanterns (fanus), plain glass oil lamps, large candlesticks and small clay oil lamps. No fire bowls or flaming torches, and no lanterns on arms of tall posts.
- This is Timurid Central Asia, not the Arabian Nights: no pierced globe lanterns, lattice balconies, onion-domed palaces, silk swags over streets or purple skies. Skies are amber and blue, shade is reed matting and undyed cotton, and most men wear felt, fur or a skullcap.
- Write every guess into [ACCURACY.md](ACCURACY.md).

## Looking at your work
With `npm run dev` running on port 5199:

```bash
node tools/shot.mjs shots/a.png "place=samarkand&cam=0,3,60,0,14,0&time=dusk&hud=0" --size 1600x900 --wait 2
node tools/bench.mjs samarkand
```

The first command takes a picture and prints errors, frame rate, draw calls and triangles. Look at wide, middle and two-metre views, at more than one hour, and with `?webgl`. The second one measures how smooth a place is.

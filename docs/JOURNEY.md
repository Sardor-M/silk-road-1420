# The full journey: Tashkent to Samarkand, 1420

"Join a caravan to the most beautiful city on Earth, 600 years ago."

You leave Tashkent with a caravan and ride about 300 km in six places, from the morning of the first day to the morning of the ninth (a loaded caravan makes about 30 to 35 km a day). Samarkand is the reward, so nothing before it shows a large blue dome.

## The six places

| # | Place | Time | What you ride through | The picture people share |
|---|---|---|---|---|
| 1 | **Tashkent bazaar** | morning | Lanes of mud-brick houses and a covered market where the caravan is loading, then out through the city gate | Sunbeams through the reed roof onto silk and melons |
| 2 | **Syr Darya** | sunrise | Reed beds, sandbars and the ferry landing; the camels cross on a flat wooden ferry | The caravan's reflection in gold water |
| 3 | **The Hungry Steppe** | day into storm | Open grass and salt flats, a domed cistern, a wall of dust that closes in and then clears | A tiny caravan in front of a kilometre-high dust wall |
| 4 | **Caravan inn** | night | The lit gate, the courtyard with sleeping camels, merchants and a storyteller, the roof | The Milky Way over the courtyard lanterns |
| 5 | **The mountain pass** | dawn | The narrow gorge near Jizzakh, a stream, falling light, then the first far view of the green valley | Riding out of shadow into sun between the cliffs |
| 6 | **Samarkand** | morning | Bazaar street, the Registan, the Ulugh Beg Madrasa | The blue portal in the first strong sun |

A ride is 400–700 m, two to four minutes. The whole road takes about 15 minutes. Every place also opens on its own (`?place=steppe`), so any of them can be shared, and visitors in a hurry can go straight to Samarkand.

## Between places
A painted route map in the style of a Timurid manuscript: the road draws itself, with the days and distance travelled, while the next place loads. Nobody waits at an empty screen.

## Code
```
src/places/index.js          the road, in order
src/places/<name>/place.js   what the place is: see below
src/places/<name>/layout.js  every shared position: start, road, exit, playable
src/places/<name>/words.js   names and notes in English and Uzbek
src/places/<name>/world/     the scene itself, small files by subject; index.js exports create(ctx)
```
Each place is its own page load (`?place=steppe`), so leaving one frees all of its memory. Only the tour stays on one page and shows the places in frames, one after another. Riding into `layout.exit` emits `leave {from, to}`; the interface shows the route map and opens the next place. Camel, caravan, people, sky, lamps, sound and interface are shared.

`place.js` exports:

| Field | Meaning |
|---|---|
| `id, layout, words` | as above |
| `time` | opening hour: dawn, day, dusk or night |
| `sky` | optional changes to `src/sky/times.js` for this place: `{ dawn: { sun: { azimuth: 262, elevation: 6 }, … } }` |
| `modules`, `scene` | what to load, and which of them has `spots`, `paths`, `light` |
| `nameAt(x, z)` | key in `words.js` for the caption shown there |
| `people` | `{ spots, walkers, keepClear }`: extra people, number of walkers on `paths` (24), posts to walk round |
| `sound` | all optional, more in `docs/SOUND.md`: `enclosed(x, z)` 0..1; `hard(x, z)` brick or rock underfoot; `wet(x, z)` wading; `water(x, z)` nearest water to the listener, `{ x, z, y?, kind: 'stream' or 'river', level? 0..1 }` or null; `crowd(x, z)` 0..1 (otherwise counted from `spots`); `birds` 0..1. Wind and storm follow `ctx.sky.weather` |
| `caravan` | `{ resting, around }`: camels lying down. `loop`: a string of three walks round (see `samarkand/place.js`). Or `travel: { road: [[x, z], …] }`: the string walks the road at its own calm pace, waits when the rider falls far behind, keeps to the roomier side so that others can pass, and stops at the end of the line |

`world/index.js` returns `{ object, colliders, heightAt(x, z), spots, paths, light?, update(dt, t) }`.
- `spots`: `{ kind, x, z, heading, y?, trade?, pose?, clip?, outfit?, face?, id? }`. Kinds: seller, buyer, talk, sit, worker, guard, scholar. An `id` lets other code find the person who stands there. See `docs/PEOPLE.md`.
- `paths`: arrays of `{ x, z }` for walkers. Use `[]` for none.
- `light`: only if walls carry baked lamp light, as in the bazaar.

`ctx.sky.setWeather({ dust: 0..1, wind: 0..1, color })` may be called every frame. `ctx.sky.weather` holds the current values. Plants and cloth should read `wind`.

Read-only parts to reuse by import: `src/world/bazaar/kit/` (batching, joinery, shapes, random), `src/world/bazaar/{layers,materials}.js`, `src/world/landscape/{builder,noise,haze,groundMaterial}.js`, `src/world/tiles`. Copy into your folder only what you must change.

## Budgets for each place
60 fps at 1600x900 on `high`, up to 600 draw calls and 6 million triangles. New download per place: up to 12 MB. Only the first place opened loads before the ride starts.

## History to check
| Subject | Care needed |
|---|---|
| Tashkent | A mid-sized walled Timurid town, mostly mud brick. Chorsu's blue dome is from the 1980s, and Kukeldash and Barak Khan are 16th century: none may appear |
| Crossing | Shahrukhiya, on the Syr Darya, was a rebuilt Timurid town. How caravans crossed there in 1420 is not certain, so the ferry is a guess |
| Domed cisterns (sardoba) | Most that survive on the steppe are later, 15th–16th century. Mark as a guess |
| Caravan inn | Rabat-i Malik (11th century) is a real model for the gate, though it stands on the Bukhara road |
| Gorge | The Jilanuti gorge, later called Tamerlane's Gate. Ulugh Beg's rock inscription there is from 1425, so the rock is still bare |
| Camels | Two-humped Bactrian and one-humped camels both worked these roads |

The rules in `ARCHITECTURE.md` apply everywhere.

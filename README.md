<div align="center">

# The Silk Road: Tashkent to Samarkand, 1420

**Ride, walk and fly the old caravan road, in 3D, in your browser.**

[Quick start](#quick-start) · [Controls](#controls) · [Documentation](#documentation) · [Contributing](CONTRIBUTING.md)

![WebGPU](https://img.shields.io/badge/WebGPU-with%20WebGL%202%20fallback-1f3b7a)
![three.js](https://img.shields.io/badge/three.js-0.188-1f3b7a)
![Node.js](https://img.shields.io/badge/Node.js-24-1f3b7a)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-c79a45)](LICENSE)

![The Registan of Samarkand in the morning](docs/images/hero.jpg)

</div>

You start above today's Uzbekistan, seen from the sky. Choose a place, dive six hundred years into the past, and land in the middle of the caravan road: bazaars, a ferry, a sandstorm, a night at the inn, and at the end the Registan of Ulugh Beg. No download, no account. In English and Uzbek.

## What you can do

- **Travel three ways.** By camel with your caravan, on foot, or on a flying carpet. One key changes between them, anywhere.
- **Play a story.** 28 jobs: deliveries, races, archery, a thief to catch, and a sealed letter for Ulugh Beg.
- **Learn the old games.** Eleven of them, at least three in every place: archery at gourds, five stones, the flying skullcap, ram and rooster duels, rope walking, kurash, kites, chillak, nine pebbles and knucklebones, each with its history.
- **Trade and talk.** Prices differ from town to town, traders haggle, and everybody speaks, in both languages.
- **Look closer.** Small hidden scenes, things to touch, four times of day and a photo mode.
- **Or just watch.** A guided flight shows the whole road in about three minutes.

|                                                                  |                                                                              |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ![On foot in Tashkent](docs/images/foot.jpg) On foot in Tashkent | ![By camel through the bazaar](docs/images/camel.jpg) By camel in the bazaar |
| ![Over Samarkand](docs/images/carpet.jpg) Over Samarkand         | ![Rope walking](docs/images/rope.jpg) Rope walking over the Registan         |

## The road

| Place                                                                 |                                                                     |                                                                 |
| --------------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------- |
| ![Tashkent, morning](docs/images/tashkent.jpg) **Tashkent**, morning  | ![Syr Darya, sunrise](docs/images/river.jpg) **Syr Darya**, sunrise | ![The Hungry Steppe](docs/images/steppe.jpg) **Steppe**, storm  |
| ![The caravan inn, night](docs/images/inn.jpg) **Caravan inn**, night | ![The gorge, dawn](docs/images/pass.jpg) **The gorge**, dawn        | ![The map from the sky](docs/images/map.jpg) **The map**, today |

Models, textures, sounds and music were made for this project, most of them by the scripts in `tools/`. Much of what you see is a guess about the past: [ACCURACY.md](docs/ACCURACY.md) says what is known and what is not.

## Quick start

You need [Node.js](https://nodejs.org) 24 (or 22.13 and later in the 22 line) and a browser with WebGPU or WebGL 2.

```sh
git clone https://github.com/Sardor-M/silk-road-1420.git
cd silk-road-1420
npm ci
npm run dev        # http://localhost:5199
```

For the finished site:

```sh
npm run build      # writes dist/
npm run preview    # http://localhost:4173
```

## Controls

`1` on foot, `2` on the camel, `3` on the carpet, wherever you are.

| Key             | On foot      | On the camel | On the carpet |
| --------------- | ------------ | ------------ | ------------- |
| `W` `A` `S` `D` | walk         | ride, turn   | speed, steer  |
| `Shift`         | run          | gallop       | rush          |
| `Space`         | jump         |              | up (`C` down) |
| `E`             | talk, touch  | get off      |               |
| `G`             | draw the bow | draw the bow |               |

`J` opens the journal, `T` changes the hour, `P` takes a picture, `?` shows the keys of the moment and `Esc` the menu. Touch and gamepad work too. All keys: [CONTROLS.md](docs/CONTROLS.md).

## Browsers

Developed and tested in **Chrome on a Mac with Apple silicon**. Safari, Firefox, Windows, Linux and real phones have not been tested yet; reports are welcome. The scenes are heavy: on a weak graphics chip they show less detail and may still be slow.

The site sends nothing anywhere: no accounts, no statistics, no requests to other servers. Settings and progress stay in your browser.

## Documentation

| Document                                | About                                               |
| --------------------------------------- | --------------------------------------------------- |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | how the project is built; start here to change code |
| [JOURNEY.md](docs/JOURNEY.md)           | how a place is made                                 |
| [GAME.md](docs/GAME.md)                 | jobs, trade and the traditional games               |
| [EXPLORE.md](docs/EXPLORE.md)           | walking, touching, talking                          |
| [CARPET.md](docs/CARPET.md)             | the flying carpet                                   |
| [PEOPLE.md](docs/PEOPLE.md)             | the townspeople, their clothes and movements        |
| [NATURE.md](docs/NATURE.md)             | plants and animals                                  |
| [SURFACES.md](docs/SURFACES.md)         | tiles, walls and materials                          |
| [SOUND.md](docs/SOUND.md)               | sound, music and voices                             |
| [ACCURACY.md](docs/ACCURACY.md)         | what is known about 1420, and what is a guess       |
| [CONTROLS.md](docs/CONTROLS.md)         | every key, touch and gamepad                        |
| [PARAMETERS.md](docs/PARAMETERS.md)     | what can be added to the address                    |
| [HOSTING.md](docs/HOSTING.md)           | putting it online, GitHub Pages, reviews by Claude  |

## Development

| Command          | What it does                                                          |
| ---------------- | --------------------------------------------------------------------- |
| `npm run dev`    | development server                                                    |
| `npm run check`  | everything CI checks: private data, lint, format, tests and the build |
| `npm test`       | the unit tests                                                        |
| `npm run smoke`  | opens the build in Chrome without a graphics card                     |
| `npm run format` | rewrites the code with Prettier                                       |

| Folder    | Holds                                                                     |
| --------- | ------------------------------------------------------------------------- |
| `src/`    | the site: places, map, camel, carpet, game, people, sound                 |
| `public/` | models, textures, voices and the map, as the site loads them              |
| `tools/`  | the scripts that make the files in `public/`, and tests in a real browser |
| `tests/`  | the unit tests                                                            |
| `docs/`   | how the parts work                                                        |

If port 5199 is taken: `npm run dev -- --port 5300`, and `BASE=http://localhost:5300` in front of the tests in `tools/`.

## Contributing

Corrections of history and of the Uzbek text are as welcome as code: see [CONTRIBUTING.md](CONTRIBUTING.md). Please report security problems as described in [SECURITY.md](SECURITY.md). Changes are listed in the [changelog](CHANGELOG.md).

## Licence

[MIT](LICENSE) for the code, models, textures and sounds made for this project. The map data in `public/atlas/`, the typeface and the libraries keep their own licences: see [THIRD_PARTY.md](THIRD_PARTY.md).

# Contributing

Thank you for helping. Small corrections can come straight as a pull request; for anything larger, open an issue first, so that no work is done twice.

## You do not have to write code

- **History.** Tell us what did not exist in 1420, or looked different, and how you know. [docs/ACCURACY.md](docs/ACCURACY.md) lists the guesses that wait for somebody who knows better.
- **Language.** Every text exists in English and in Uzbek (Latin script). Corrections by native speakers are very welcome.
- **Devices.** Reports from Safari, Firefox, Windows, Linux and real phones help most.

## Setting up

Follow the quick start in the [README](README.md). Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before you change code: it says how a module is built and what it may cost.

Before you open a pull request:

```sh
npm run format
npm run check
```

Then look at the change in the browser, also with `?webgl`. Pictures before and after make a review much easier.

## Tests in a real browser

These drive Chrome with the real keys while `npm run dev` runs. They need a computer with a graphics chip, so GitHub does not run them. Take those that fit your change:

| Test                                       | What it does                                                          |
| ------------------------------------------ | --------------------------------------------------------------------- |
| `node tools/robot.mjs`                     | rides for hours in seconds and lists where a camel gets stuck         |
| `node tools/road.mjs`                      | rides the whole road from Tashkent to Samarkand                       |
| `node tools/leave.mjs pass samarkand`      | rides from one place to the next and opens the map                    |
| `node tools/explore/test.mjs samarkand`    | gets off, walks and touches everything; `--touch` does it by finger   |
| `node tools/carpet/test.mjs samarkand`     | flies the carpet and fails when it hits a wall or somebody            |
| `node tools/carpet/ways.mjs`               | follows every guided flight and fails when it touches a wall          |
| `node tools/carpet/landings.mjs samarkand` | asks for a landing from 150 random spots in the air                   |
| `node tools/hour.mjs`                      | changes the hour all the way round in every place                     |
| `node tools/phone.mjs`                     | opens every place at the size of a phone                              |
| `node tools/lang.mjs`                      | first screen, menu and credits in both languages                      |
| `node tools/bench.mjs samarkand`           | frame times on automatic quality                                      |
| `node tools/built.mjs dist`                | plays the finished build; needs `npm run build`, but no `npm run dev` |

If the site runs on another port, put `BASE=http://localhost:5300` in front. Pictures go to `shots/`, which is not part of the repository.

## Code

- Small files with clear names. A comment says why something is so, where the code cannot say it.
- No dead code, no debug output, no paths of your own computer.
- Everything a visitor reads exists in both languages. Uzbek oʻ and gʻ are written with U+02BB, and the hard sign with U+02BC.
- Nothing may be made anew in every frame if it can be made once. Whatever a module adds to the graphics memory, it also releases.
- `eslint-disable` needs a reason next to it.

## Pictures, models and sounds

Add only what you made yourself or what may be used under a free licence, and enter the latter in [THIRD_PARTY.md](THIRD_PARTY.md). Keep the script that makes a file in `tools/`. Textures are WebP, models GLB or packed binary, and no file may be larger than 12 MB. Reference photographs stay out of the repository.

To make models and textures again you need more than Node: the Python scripts in `tools/` run inside [Blender](https://www.blender.org) 5.2, which brings Python and numpy along. The head of each script shows its command, for example `blender --background --factory-startup --python tools/people/build.py -- all`. On a Mac, `blender` is `/Applications/Blender.app/Contents/MacOS/Blender`. The cliffs of the pass need only a Python with numpy: `PY=python3 bash tools/pass/build.sh`. Half-finished work stays in `tools/*/.cache`, which is not part of the repository. The voices need Python too, see [SOUND.md](docs/SOUND.md#recording-new-lines). The `.mjs` scripts need Node, and those that draw also Chrome and `npm run dev`.

## The year 1420

No tomatoes, potatoes, maize, chillies or tobacco. No Sher-Dor and no Tilya-Kori madrasa on the Registan. Light comes from oil lamps, candles and lanterns, not from fire bowls or torches. Write new guesses into `docs/ACCURACY.md`.

## Licence

By contributing you agree that your work is published under the [MIT licence](LICENSE), and you confirm that you have the right to give it.

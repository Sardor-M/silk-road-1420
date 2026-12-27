# The Silk Road: Tashkent to Samarkand, 1420

A journey through six places on the old caravan road, in 3D, in the browser. You start from a map of today's Uzbekistan seen from the sky, fly down six hundred years into the past, and go on by camel, on foot or on a flying carpet. People along the road have work for you: races, deliveries, a thief to catch, and a sealed letter for Ulugh Beg. You can trade along the way, shoot with the bow, and play a traditional game in each place. In English and Uzbek.

![The Registan of Samarkand at dusk](docs/images/hero.jpg)

|                                                                   |                                                                 |                                                                              |
| ----------------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ![Tashkent, morning](docs/images/tashkent.jpg) Tashkent, morning  | ![Syr Darya, sunrise](docs/images/river.jpg) Syr Darya, sunrise | ![The Hungry Steppe, storm](docs/images/steppe.jpg) The Hungry Steppe, storm |
| ![The caravan inn, night](docs/images/inn.jpg) Caravan inn, night | ![The gorge, dawn](docs/images/pass.jpg) The gorge, dawn        | ![The map from the sky](docs/images/map.jpg) The map from the sky            |

![Riding through the bazaar of Samarkand, with the small map and the journal](docs/images/game.jpg)

Models, textures, sounds and music were made for this project, most of them by the scripts in `tools/`. Much of what you see is a guess about the past: [docs/ACCURACY.md](docs/ACCURACY.md) says what is known and what is not.

## Quick start

You need [Node.js](https://nodejs.org) 24 (or 22.13 and later in the 22 line) and a browser with WebGPU or WebGL 2.

```sh
git clone https://github.com/Sardor-M/silk-road-1420.git
cd silk-road-1420
npm ci
npm run dev        # http://localhost:5199
```

If that port is taken: `npm run dev -- --port 5300`, and `BASE=http://localhost:5300` in front of the tests in `tools/`.

For the finished site:

```sh
npm run build      # writes dist/
npm run preview    # http://localhost:4173
```

## Commands

| Command                                  | What it does                                                                  |
| ---------------------------------------- | ----------------------------------------------------------------------------- |
| `npm run dev`                            | development server                                                            |
| `npm run build`                          | finished site in `dist/`                                                      |
| `npm run preview`                        | serves `dist/`                                                                |
| `npm run check`                          | everything below up to the build, in the order CI uses                        |
| `npm run private`                        | looks for keys, personal data and oversized files                             |
| `npm run lint`                           | ESLint                                                                        |
| `npm run lint:promises`                  | looks for a missing `await` or `catch`                                        |
| `npm run format:check`, `npm run format` | Prettier: check, or rewrite                                                   |
| `npm test`                               | texts in both languages, files of the map, free way through the bazaar street |
| `npm run smoke`                          | opens the build in Chrome without a graphics card                             |

## Controls

`1` on foot, `2` on the camel, `3` on the carpet, wherever you are. The same three buttons stand in the lower right corner, with the keys worth knowing above them; `?` hides and shows those.

| On the camel     |                                |
| ---------------- | ------------------------------ |
| `W` `S`, `A` `D` | ride, stop and back up; turn   |
| `Shift`          | gallop                         |
| drag             | look around                    |
| `V`              | from the saddle or from behind |
| `B`              | ring the bell                  |
| `R`              | back to the start              |
| `E`              | get off                        |

| On foot                  |                                 |
| ------------------------ | ------------------------------- |
| `W` `A` `S` `D`, `Shift` | walk, hurry                     |
| click, then mouse        | look around                     |
| `E`                      | touch, talk, sit, climb back on |
| `Space`                  | jump                            |
| `V`                      | your own eyes or from behind    |
| `C`                      | call the camel                  |
| `N`                      | notebook of what you have found |

| On the carpet                    |                      |
| -------------------------------- | -------------------- |
| `F`                              | call it, and land it |
| mouse, or `A` `D` and the arrows | steer                |
| `W` `S`                          | faster, slower       |
| `Space` `C`                      | up, down             |
| `Shift`                          | rush                 |

In the game: `E` talk, trade and play, `X` refuse or give up a job, `J` journal, `G` hold to draw the bow and let go to shoot, `Q` greet people. See [docs/GAME.md](docs/GAME.md).

Everywhere: `Esc` menu, `T` time of day, `P` take a picture, `H` hide everything on the screen, `M` sound.

**Touch.** On the camel, hold a finger down to ride, slide it to turn and push it up to gallop. On foot the left thumb walks, the right one looks, and a tap on a star touches the thing. On the carpet, slide a finger to steer. Buttons on the screen do the rest. **Gamepad.** The left stick moves, the right one looks.

**The map** opens first and leads to every place; the menu leads back to it. **The tour** is a button on the map: the carpet flies by itself through all six places in about three minutes. You can look around, take over the steering or leave at any time.

## Page parameters

Add them to the address, for example `?place=steppe&by=carpet`.

| Parameter | Values                                                              |
| --------- | ------------------------------------------------------------------- |
| `place`   | `tashkent`, `river`, `steppe`, `inn`, `pass`, `samarkand`           |
| `map`     | a place: opens the map above it                                     |
| `by`      | `carpet` or `camel`                                                 |
| `tour=1`  | the guided flight, on from this place                               |
| `from`    | a place: opens with the flight along the road from there            |
| `at`      | `x,z,heading`: where to begin in the place, as in a shared link     |
| `lang`    | `en` or `uz`                                                        |
| `time`    | `dawn`, `day`, `dusk`, `night`                                      |
| `quality` | `low`, `medium`, `high`, `film`; otherwise chosen for your computer |
| `webgl`   | uses WebGL 2 even where WebGPU works                                |

For development:

| Parameter            | Effect                                                             |
| -------------------- | ------------------------------------------------------------------ |
| `cam=x,y,z,tx,ty,tz` | a fixed camera and the point it looks at                           |
| `fov=50`             | angle of the camera in degrees                                     |
| `hud=0`              | no opening, no interface, no sound                                 |
| `only=madrasa,tiles` | loads just these parts                                             |
| `bot`                | straight in, for scripts that ride by themselves                   |
| `game`               | the game also with `bot`                                           |
| `freeze=2.5`         | stops the clock after so many seconds                              |
| `storm=0.7`          | holds the storm of the steppe at one moment, 0 to 3                |
| `people=faces`       | a line-up of people, only with `npm run dev`; see `docs/PEOPLE.md` |
| `inside`             | set by the tour itself for the place in its frame; not for links   |

All of them are read and checked in `src/core/params.js`. A value that makes no sense counts as not given.

## Folders

| Folder                                     | Holds                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------- |
| `src/places/`                              | the six places, one folder each                                           |
| `src/atlas/`                               | the map from the sky, the flight and the tour                             |
| `src/ride/`, `src/explore/`, `src/carpet/` | the camel, walking and touching, the carpet                               |
| `src/game/`                                | jobs, trade, traditional games, the journal                               |
| `src/actors/`, `src/nature/`, `src/finds/` | camels and people, plants and animals, small hidden scenes                |
| `src/world/`, `src/surfaces/`              | shared buildings, tiles and materials                                     |
| `src/core/`, `src/sky/`                    | renderer, picture, quality, light                                         |
| `src/audio/`                               | all sound, made in the browser, and the voices                            |
| `src/ui/`                                  | opening, menu, hints, credits, words                                      |
| `public/`                                  | models, textures and the map, as the site loads them                      |
| `tools/`                                   | the scripts that make the files in `public/`, and tests in a real browser |
| `docs/`                                    | how the parts work, starting with [ARCHITECTURE.md](docs/ARCHITECTURE.md) |

## Browsers

The site asks for WebGPU and falls back to WebGL 2, with a plainer picture. Without either it says so.

It is developed and tested in **Chrome on a Mac with Apple silicon**. Phones have only been tested as a phone-sized window with simulated touch. Edge uses the same engine as Chrome and should behave alike. **Safari, Firefox, Windows, Linux and real phones have not been tested by the author**; reports are welcome. The scenes are heavy: a computer without a separate or a recent built-in graphics chip will show less detail and may still be slow.

Visitors whose system asks for less motion get a painted map instead of the flights. The browser remembers the language, the hints already seen, the things found and similar settings on the device. The site sends nothing anywhere: no accounts, no statistics, no requests to other servers.

## Putting it online

`dist/` is a plain static site, and any web server can deliver it. It must be served over `https`, because browsers offer WebGPU only there. If it does not live at the root of a domain, build it with its folder:

```sh
npm run build -- --base /silk-road/
```

### GitHub Pages

The workflow `pages.yml` does nothing until it is turned on:

1. Settings, Pages, Source: choose **GitHub Actions**.
2. Settings, Secrets and variables, Actions, tab **Variables**: add `PAGES_ENABLED` with the value `true`.
3. Actions, **Publish to GitHub Pages**, **Run workflow** on `main`.

Every later version is published in the same way, by hand. Remove the variable to turn publishing off again. GitHub has a [soft limit of 100 GB of traffic a month](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) for a site, and one place is a download of 20 to 35 MB, so a well visited copy needs another host.

### Reviews by Claude

`claude-code-review.yml` reviews pull requests, and `claude.yml` answers when somebody with write access writes `@claude` in an issue or a pull request. Both stay silent until the owner sets them up:

1. Install the [Claude GitHub App](https://github.com/apps/claude) for this repository.
2. Create an API key in the [Claude Console](https://platform.claude.com).
3. Settings, Secrets and variables, Actions, tab **Secrets**: add it as `ANTHROPIC_API_KEY`.

Runs are billed to that key. With a Claude subscription, run `claude setup-token` instead, save the token as `CLAUDE_CODE_OAUTH_TOKEN`, and in both files replace `ANTHROPIC_API_KEY` by that name and the input `anthropic_api_key` by `claude_code_oauth_token`. Pull requests from forks get no secrets and are not reviewed by Claude. The [official guide](https://code.claude.com/docs/en/github-actions) has the details.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Corrections of history and of the Uzbek text are as welcome as code. Please report security problems as described in [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE) for the code, models, textures and sounds made for this project. The map data in `public/atlas/`, the typeface and the libraries keep their own licences: see [THIRD_PARTY.md](THIRD_PARTY.md).

# Page parameters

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

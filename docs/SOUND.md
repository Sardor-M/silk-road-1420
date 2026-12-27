# Sound

Everything you hear except the voices is computed in the browser when the page opens. The code is in `src/audio/`. Most of it
works by itself: wind, crowd, birds, crickets, footsteps, robe and breath, people who talk to each other, the camel, music. A place
only says what it is made of and where its sources are. Everything here is optional.

## What a place says: `sound` in `place.js`

| Field | Meaning |
|---|---|
| `ground(x, z, y)` | what a foot meets: `earth` `gravel` `sand` `brick` `wood` `carpet` `water`, or null for the usual ground. `y` is the height of the foot, so a deck can differ from the river below it |
| `enclosed(x, z)` | 0 in the open, 1 in a street, a vault or a gorge. Brings the crowd closer, keeps the wind out and adds an echo |
| `crowd(x, z)` | 0..1, otherwise counted from the people nearby |
| `water(x, z)` | the nearest water, `{ x, z, y?, kind: 'stream' or 'river', level? }`, or null |
| `birds` | 0..1 |
| `music` | 0..1, how readily music begins |

`hard(x, z)` and `wet(x, z)` still work and mean brick and water. A floor that stands above the ground counts as brick unless `ground` knows better.

## Sources that belong to the scene: `sounds`

The module named by `place.scene` returns them beside `spots`. They are heard near, small and in their direction, above all on foot.

```js
sounds: [
  { name: 'flap', at: { x: 4, y: 3, z: -12 } },                         // goes on and on
  { name: 'loom', at: { x: 9, y: 1, z: 30 }, every: [1.1, 1.3], hours: ['dawn', 'day'] },
  { name: 'bleat', at: () => goat.position, every: [8, 25], when: () => goat.visible },
]
```

`level` multiplies the loudness (1 unless given), `reach` is how many metres away it still counts (18), `hours` are the hours of the day.
The six nearest sources that go on are heard; twenty or thirty in a place are fine.

| | |
|---|---|
| go on | `stream` `river` `oven` `lamp` `flap` (awning, tent) `leaves` `reeds` `flies` `bees` `simmer` (a pot) `mill` (a turning stone) |
| need `every` | `hammer` `loom` `saw` `chop` `sweep` `knead` `drip` `splash` `oar` `rope` `creak` `door` `coins` `clink` `smallbell` `bell` `pigeon` `sparrow` `lark` `swallow` `wings` `dog` `cluck` `bleat` `snort` `hoof` |

## One sound, once

`tools.sound(name, { at, level, rate })` in a thing's `run`, or anywhere else:

```js
ctx.events.emit('sound at', { name: 'splash', at: oar.position });
```

`level` multiplies the loudness that suits the name: 1 unless given, 0.5 is discreet, 2.5 the most. Hammers, doors, bells, wings, hooves,
animals and splashes carry far; the rest is heard only close by.
All names above work, and those of touch: `pottery` `metal` `cloth` `paper` `water` `wood` `grain` `strings`, `take` and `put` (which
sound like the thing's material), `pour` `drink` `chew` `scratch` `knock` `page` `whistle`.

**Things you can hold:** say what they are made of with `material: 'pottery'` (or another of the eight) beside `kind`. Without it the
English name decides, and an unknown one sounds like wood.

## Voices

Everybody speaks the words you read, in English and Uzbek. The lines lie in `public/voices/` and are fetched when they are needed;
`src/audio/spoken.json` knows who says what and for how long, so that captions and lips keep pace. A line without a recording is
murmured without words, by `src/audio/speech.js`. The voice of a stranger follows from the person's outfit and face; a thing may choose
`voice: 'man' | 'young' | 'elder' | 'woman' | 'grandmother' | 'child'`.
For an event that needs no button, such as a quarrel over a price:

```js
ctx.events.emit('voice', { at: { x, y: 1.55, z }, voice: 'man', text: 'Forty? For this?', heat: 1 });   // heat 0 calm, 1 cross
ctx.events.emit('voice', { person, at, text, earnest: true });   // somebody talks to you: everybody else falls silent
ctx.events.emit('voice end');                                    // and has finished; with a `who`, only that voice stops
```

Whoever has words of their own is named with `speaker: 'tashkent.clerk'`. `voice soon` with the same fields fetches a line ahead of time.

Give `person` or `who`, and a new line cuts the same speaker's old one short. `toYou: true` marks a remark meant for you, which also
reaches the camera behind you. No more than two voices sound at once, talk between others gives way to what is said to you, and an
open journal or menu silences everybody. `node tools/game/voices.mjs` counts them.

### Recording new lines

The lines are spoken by open models on your own computer. English comes from [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M), which
needs 80 MB on disk and under 1 GB of memory. Uzbek needs a larger one, the [Uzbek fine-tune](https://huggingface.co/Abduqayum/uzbek-tts-natural-speech-chatterbox)
of [Chatterbox](https://github.com/resemble-ai/chatterbox), which imitates the synthetic voices of Kokoro, so everybody sounds alike in both
languages and no real person is copied. Every take is written down again by Whisper, and Uzbek lines are said anew if the words are wrong.
Who has which voice stands in `tools/voices/cast.mjs`.

No model runs in the browser: every line is known beforehand, and a recording of about 20 KB is far lighter than a model of 80 MB.

```sh
node tools/voices/script.mjs script.json                             # collects every line
python tools/voices/english.py script.json takes                     # records the English lines that are missing
python tools/voices/uzbek.py script.json samples takes               # records the Uzbek lines that are missing
node tools/voices/table.mjs script.json                              # writes src/audio/spoken.json
```

After changing a line, run them again. Both recorders need `librosa`, `ffmpeg` and `LISTENER`, the command that starts `tools/voices/listen.py`.
`english.py` also needs `SPEAKER`, the command that starts the Swift program in `tools/voices/kokoro` on a Mac. `uzbek.py` needs `chatterbox-tts`
and `VOICE_MODELS`, a folder with the files of both Chatterbox models in `chatterbox/` and `chatterbox-uzbek/`; `samples` holds a few seconds
of every Kokoro voice, such as `bm_george.wav`.

## Music

A long-necked lute with a reed flute or a frame drum plays one short piece, never the same twice, and then leaves the place to itself
for minutes. Near somebody with the movement `sit_lute` the lute is heard from their hands.

All three play together only at the end of the road:

```js
ctx.events.emit('ending');
```

Whatever is being played gives way. A slow drum at once, the lute alone, flute and drum with it after 7 seconds, the last long note
from 19 to 26, and then the city again, which was a little quieter meanwhile. The guided flight ends in Samarkand with the same close
and ignores the event.

## The carpet and the guided flight

`src/carpet/` only has to keep `ctx.carpet.state`. While it is not `'none'`, air grows with speed and thin wind with height, the wool
flutters, and a hard turn or a sudden gain of speed is heard; steps and breath stop. All of it is read from the way the camera takes.
What only the scene can know comes as `'sound at'`:

| | |
|---|---|
| `rush` | something big goes by very close: a wall, an arch, a tower |
| `flock` | pigeons burst up all at once |
| `snap` | the cloth cracks |

`state` `'touring'` starts the music of this place: one tune in six parts of about 25 seconds, for a lute at dawn in Tashkent, broken
chords on the river, a lone flute in the steppe, a low lute at night, a climbing drum in the gorge, and everybody in Samarkand. Each part
begins on the note on which the one before ended, so the clouds between two places need no sound but wind. The parts are in
`src/audio/tour.js`. News from the map to the flight sound carries `tour: true` meanwhile, which keeps its own music out.

## Check it

`node tools/audio/check.mjs` renders every sound and whole scenes to numbers and stops at clipping, clicks, silence or loops that
jump; `--pictures` adds spectrograms in `shots/audio/`. Numbers cannot tell whether something is pleasant: listen as well.

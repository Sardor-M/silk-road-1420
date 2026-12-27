# The flying carpet

`F` or `3` calls it; `F`, `1` or `2` lands it, `2` with the camel waiting behind you. It glides by itself; the mouse steers, `W` and `S` change the pace, `Space` and `C` the height, `Shift` is a rush. On a phone one finger steers and a button rushes; on a gamepad the left stick steers. The code is in `src/carpet/`.

| File | What it does |
|---|---|
| `index.js` | the states `none`, `flying`, `touring`, `landing`, and how you step on and off |
| `space.js` | what is solid, read once from the triangles of the place in cells of half a metre |
| `flight.js` | gliding, climbing over things, finding streets and arches, turning back at the edge, backing out of dead ends |
| `ranges.js` | how far and how high it flies in each place |
| `spots.js` | where it can land, and where it waits to be stepped on |
| `tour.js`, `tours/` | the guided flight of each place |
| `film.js` | loads such a flight, and tells with `endsOf(id)` how it begins and ends, so that a camera can take it over |
| `cloth.js`, `seat.js` | the carpet, and what you see from it |
| `ahead.js` | sends shapes to the graphics card before the carpet reaches them |
| `air.js`, `close.js` | dust, leaves, motes, and the sound of walls that rush by |

`tools/carpet/weave.py` weaves the pattern.

## For a place
- **Solid things.** Every mesh of the place's own modules is solid, except transparent, skinned and generated ones. Trees tell their crowns in `userData.crowns`. Set `userData.crowns` in the same way for anything large that is made in a shader.
- **Range.** Add a line to `ranges.js` when the place looks good further out, or worse. Past the line the carpet turns back within 40 m, and the air is as thick high up as `ARRIVALS[id].haze` says.
- **Moving things.** Set `userData.moves` on a mesh that runs, flies or blows about, or it is a wall for ever where it stood at the start.
- **Awnings.** Over a full street there may be no clear way down. The carpet then takes the one that brushes the least cloth.
- **Water.** The carpet does not land where `sound.wet(x, z)` of the place is true.
- **People** look up, wave, duck and step aside by themselves when `ctx.player.flying` is true (`src/actors/people/`).

## A guided flight
`tours/<id>.js` holds three lists. Times are seconds from the start, places are metres.
```js
export default {
  fromMist: true,                        // it comes from the place before, out of thin mist
  way: [[0, -42, 3.4, 222], …],          // time, x, y, z of the carpet
  look: [[0, -42, 3, 190], …],           // time, x, y, z of what you look at; the times are its own
  say: [{ at: 1.5, for: 6.5, en: '…', uz: '…' }],
};
```
Keep it between 22 and 28 seconds; only the last place takes the full time, so that the whole road stays near three minutes. It begins and ends in motion: sinking along the road from the place before, and for the last 2 to 3 seconds climbing along the road to the next one at 30 m/s or more. Only the very first beginning and the very last end are calm. Something surprising first, life close by, the great view last. Use only facts from `ACCURACY.md`. If a wall is built in the way later, the flight bends over or under it; `tools/carpet/test.mjs` tells where.

## From outside
```js
ctx.carpet.state                       // 'none' | 'flying' | 'touring' | 'landing'
ctx.carpet.board({ from, toward })     // in the air at once; without from it comes to you
ctx.carpet.leave()                     // lands and lets you off
ctx.carpet.tour(id, { onEnd, onward }) // goes on where the visitor left it; onward: at its end it flies on into the mist
ctx.carpet.hold(true)                  // the guided flight waits
ctx.carpet.progress                    // 0..1
```

## Check
```sh
node tools/carpet/test.mjs samarkand   # steps on, flies at random, tours, lands, walks; no wall and nobody may be hit
```

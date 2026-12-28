# The game: work, trade and play on the road

Stars over people's heads show what they offer: gold for work, white for trade, red for a traditional game. Jobs, trade and games pay in tanga, tanga buys robes and dyes, and the sealed letter leads through all six places to Ulugh Beg. The code is in `src/game/`.

| Key | |
|---|---|
| `E` | talk, accept, trade, play |
| `X` | refuse, give up a job |
| `J` | journal: work, games, trade, bazaar, map |
| `G`, or the right mouse button | hold to draw the bow, let go to shoot |
| `Q` | greet people |
| `Shift` | gallop, for as long as the camel has breath |
| `Space` | jump, on foot |
| `V` | through your own eyes or from behind |

On a phone, hold a finger down to ride and push it up to gallop. The journal, the bow, the greeting and the jump have buttons.

## Files
| File | Holds |
|---|---|
| `index.js` | puts it together; `ctx.game` is what the rest of the site may use |
| `jobs/<place>.js` | the people, the jobs and the lost purses of a place |
| `runner.js` | takes a job from the offer to the pay |
| `cast.js`, `nav.js` | everybody the game moves, and the ways they find |
| `hero.js` | you, seen from behind |
| `goods.js`, `stall.js` | prices along the road; the trader's page and the haggling |
| `bow.js` | bow, arrows and gourds on poles |
| `chatter.js`, `lines.js` | what people in the street say, and how they answer a greeting |
| `day.js` | the light that changes while you play |
| `play/` | the eleven traditional games |
| `marks.js`, `minimap.js` | stars, gates and purses in the world, and the small map |
| `thread.js` | the silk thread on the ground that leads to the goal |
| `watch.js`, `breakables.js` | the town guard; pots and melons |
| `hud.js`, `journal.js`, `game.css` | everything on the screen |
| `dyes.js` | colours for the camel cloths and the carpet |
| `save.js`, `words.js` | what the browser remembers; texts in both languages |

## Finding your way

There is always one goal in the upper left corner, and a silk thread on the ground and on the small map leads there. Without a job, `proposal()` in `src/game/index.js` chooses it: first the letter, then one job nearby, the traditional game, and the road to the next place. A job that was refused is not proposed again on this visit. *Show the way* in the journal leads to any other job, and the menu turns the thread off.

The lower right corner says how you travel (`src/ui/ways.js`): *On foot*, *Camel* and *Carpet*, or `1`, `2` and `3`. The one you are on is lit, and a camel that is far away comes by itself. The keys worth knowing on that way stand above it; `W A S D` are not among them, because everybody knows them. They light up when pressed and work with the mouse too. They fold away after a while, and `?` brings them back.

What needs its moment is taught by `src/ui/hints.js`: the bow beside a gourd, greeting beside a person, the journal after the first job. A hint goes as soon as you have done it and never comes back.

## A job
```js
{
  id: 'tashkent.pots', kind: 'courier', giver: 'potter', pay: 35, seconds: 48, fragile: true,
  title: t('…', '…'), offer: t('…', '…'), thanks: t('…', '…'),
  steps: [{ do: 'meet', who: 'bride', text: t('…', '…') }],
}
```

`kind` is `story`, `courier`, `gather`, `race`, `flight` or `escort`. Without `seconds` there is no clock. `fragile` jobs fail after three hard knocks.

| `do` | Done when |
|---|---|
| `go` | you are at `at` |
| `meet` | you are beside `who`; `line` is what they say |
| `race` | you rode through all `gates`, `[x, z]` |
| `sky` | you flew through all `gates`, `[x, metres above the ground, z]` |
| `gather` | you picked up everything in `at`, a list of `[x, z]` |
| `chase` | you caught the thief, who starts at `from` and runs along `route` |
| `escort` | `who` has followed you from `from` to `to` |
| `shoot` | your arrows broke the gourds in `at` |

Within 62 % of the time you earn a gold star, within 80 % a silver one. A job you repeat pays 40 %.

The finale in Samarkand opens once the other five parts of the letter are delivered.

## Trade
Every place has one trader. Goods are cheap where they come from and dear at the other end of the road; prices move a little from trip to trip, and fall when you sell much at once. Stop the haggling mark near the middle for a better price. Your camel carries 8 loads, and 2 more for every title you earn. People you greet sometimes tell where something sells well.

## Traditional games
| Game | `play/` | Where |
|---|---|---|
| varrak, the paper kite | `kite.js` | Tashkent |
| chillak, stick and peg | `stick.js` | Syr Darya |
| kurash, wrestling belt to belt | `wrestling.js` | Hungry Steppe |
| toʻqqiz qumaloq, nine pebbles, by the full rules | `pebbles.js`, `sowing.js` | caravan inn |
| oshiq, knucklebones | `bones.js` | gorge |
| dorboz, walking the rope | `rope.js` | Tashkent, Samarkand |
| qabaq, shooting at gourds | `archery.js` | Tashkent, steppe, Samarkand |
| besh tosh, five stones | `stones.js` | everywhere but the steppe |
| doʻppi tashlar, the flying cap | `cap.js` | Tashkent, Syr Darya, Samarkand |
| qoʻchqor urishtirish, the ram fight | `rams.js` | Tashkent, steppe, gorge, Samarkand |
| xoʻroz urishtirish, the rooster duel | `roosters.js` | Tashkent, inn, Samarkand |

Every place has at least three, and both cities have the whole fair. The animals never bleed: whoever has had enough turns away.

Each game has three medals, pays for a better medal than before, and ends with a short true note. The notes stay in the journal. Titles, rules, notes and words are in `play/about.js`; [ACCURACY.md](ACCURACY.md) has the sources.

A game is a module with `create(stage)` that returns `{ object, begin, update, view, leave }`. `play/index.js` does the rest: card, camera, pointer, medals and pay. Rams and roosters come from `play/beasts.js`, cursor, ring, onlookers and dust from `play/props.js`. Where a game is played stands in `games` of `jobs/<place>.js`, who watches it and the ground it needs in `jobs/crowds.js`. Nothing grows on that ground and passers-by go round it (`jobs/grounds.js`):

```js
{ id: 'kite', host: 'boy', at: [-128, -13], heading: -0.35, room: 7, park: [5, -7], audience: [] }
```

## The town guard
Tashkent, the inn and Samarkand have guards. Galloping into people and breaking pots fills three stars; then two guards run after you. Stay out of reach for a few seconds, or pay 15 tanga. The stars fade when you behave.

## Tests
With `npm run dev` running:

```sh
node tools/game/check.mjs [place …]        # can everybody be reached, and is the time fair?
node tools/game/play.mjs [place or job …]  # a rider plays the jobs from offer to pay
node tools/game/traditional.mjs [place …] [--games=cap,rams]  # a steady hand plays the traditional games to the end
node tools/game/keys.mjs [webgl]           # talking, trading, greeting, shooting and paying, with real keys
node tools/game/walk.mjs [place …] [--wander]  # walks with real keys: no jolts, no camera in a wall, no climbing on air
node tools/game/ways.mjs [place …]         # camel, foot, carpet and back with the buttons on the screen
node tools/game/voices.mjs [place] [en|uz] # never a babble of voices, and everybody speaks in words
node tools/game/layout.mjs [en | uz]       # no words or buttons on top of each other, from a wide window to a phone
```

`SHOTS=<folder>` saves pictures of `play.mjs` and `keys.mjs`, `--shots=<folder>` those of `traditional.mjs`. The page parameter `game` switches the game on for scripts that open the page with `bot`.

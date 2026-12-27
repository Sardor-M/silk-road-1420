# People

The crowd of every place: up to 160 people with their own face, clothes, work and temper. Code is in `src/actors/people/`, the models are sculpted by `tools/people/`.

## Placing people
A place lists `spots` and `paths` (see `docs/JOURNEY.md`). A spot is `{ kind, x, z, heading, y?, trade?, pose?, clip?, outfit?, face?, id? }`.

- `kind` alone is enough: seller, buyer, talk, sit, worker, guard, scholar. Two `talk` spots within 1.6 m become partners who speak in turn.
- `clip` names a movement. The clothes and the things in hand follow from it.
- `outfit` and `face` fix who it is. Leave them out for variety.
- `id` lets other code find the person. People with an id also stay on `low`, where the crowd is thinner, when their spot is in `place.people.spots`.

| Movements | |
| --- | --- |
| standing | `stand` `stand_clasped` `stand_behind` `talk` `talk_both` `listen` `story` `laugh` `wave` `bow` |
| trade | `sell` `buy` `weigh` `offer` (a bowl, on both palms) `pour` (water or sherbet from a ewer) |
| work | `hammer` `lay` `heave` (lifts bales) `sweep` `guard` `lean_staff` |
| seated, on the ground at `y` | `sit` `sit_sell` `sit_read` `sit_talk` `sit_bow` `sit_lute` `sit_knead` (dough in a wooden bowl) |
| walking, for people on `paths` | `walk` `walk_folded` `walk_behind` `walk_staff` `walk_shoulder` `walk_head` `walk_hold` `walk_lead` (a rope in the hand) `run` |

`own_stand`, `own_walk` and `own_run` belong to the visitor seen from behind. `src/game/hero.js` mixes them by speed (`p.gait`), so the feet never slide.

Outfits: traveller (the visitor's coat), merchant, chapan, scholar, worker, guard, woman, dervish, child, seated.
Faces: persian, tajik, turkic, steppe, elder, elder_turkic, indian, chinese, woman, woman_persian, woman_turkic, woman_old, child, girl.

## What they do by themselves
They look at a visitor within 9 m and look away again. On foot you are greeted within 3.4 m with a nod or a hand on the heart. They make way for you and for the camel. Children run after you for a while. They blink, breathe, shift their weight and never move in step.

## Talking to them
`ctx.modules.people` offers:

| Call | |
| --- | --- |
| `find(id)` or `find({ x, z })` | the person at a spot, or the nearest one |
| `greet(person)` | smiles, nods, lays a hand on the heart if the hands are free |
| `talk(person, { seconds })` | faces the visitor and speaks with mouth and hands, then listens. Without `seconds` until told otherwise |
| `listen(person)` | faces the visitor, quiet |
| `release(person)` | back to work |
| `headOf(person, out)` | the point between the eyes, copied into `out` |
| `meet({ x, z, id? })` | all of this for one conversation with somebody within 1.6 m, or within 2.6 m if they face the place, as shopkeepers do: `{ person, face, listen(), speak(), leave() }`, or null |

They answer `null` before the first frame, when nobody is there yet.

## Levels of detail
Within 4.4 m the nearest five are drawn as portraits: pores, wet eyes, lids, single hairs, finger joints, stitched hems. Portraits load after the start and are left out on `low` and in WebGL. Beyond that come near (8 m), middle (24 m) and far.

## Changing the models
```
blender --background --factory-startup --python tools/people/build.py -- head.persian hat   # parts whose names start so; "all" for everything
blender --background --factory-startup --python tools/people/textures.py -- <folder>        # add "cloth" to skip the faces
node tools/people/encode.mjs <folder>
```
On the development server `?only=people&people=faces` shows a line-up. `src/actors/people/stage.js` lists the others.

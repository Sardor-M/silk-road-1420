# On foot: walking and touching

`E` or `1` gets off the camel, `2` brings you back onto it. From there you walk with `W A S D`, look with the mouse (one click locks it, dragging works too), hurry with `Shift`, touch with `E`, call the camel with `C` and open the notebook with `N`. `F` calls the flying carpet, see [CARPET.md](CARPET.md). On a phone the left thumb walks and the right one looks; a gamepad works as well. The code is in `src/explore/`, the riding in `src/ride/`.

## Give a place something to touch
Create `src/places/<id>/things.js`. It is found by its name, loaded after everything else, and called once:

```js
export default function things(ctx, world) {   // world: what the module named by place.scene returned
  return [ /* things */ ];
}
```

| Field | Meaning |
|---|---|
| `id` | unique in the place; the notebook remembers it |
| `kind` | `hold`, `talk`, `use`, `sit` or `go` |
| `verb` | a key of `VERBS` in `src/explore/words.js`: `smell`, `take`, `ring`, `sit`, `climb` … Add missing ones in both languages |
| `name` | `{ en: 'the saffron', uz: 'zaʼfaron' }`, lower case, English with its article. It becomes “Smell the saffron” / “Zaʼfaronni hidlash” |
| `at` | `{ x, y, z }`, or a function that returns it for things that move. The point the hand goes to |
| `reach` | metres from the eyes, 2.2 unless given |
| `note` | `{ en, uz }`, one or two sentences, true or gently funny |
| `when` | `() => boolean`; hides the thing while false |
| `run(ctx, tools)` | what happens, may be `async` |
| `done(ctx)` | called at the end |
| `keep: false` | leaves it out of the notebook |

The notebook has a page for each place: things touched, people met (`kind: 'talk'`) and the hidden scenes of `finds.js`, found or not.

Six or seven good things in a place are plenty. Put them where people stop anyway, a few steps apart.

### hold
Taken into the hand, turned under a soft light, put back where it was.
```js
{ id: 'saffron', kind: 'hold', verb: 'smell', at: bowl.position, object: bowl, showing: [0.75, 0, 0],
  name: { en: 'the saffron', uz: 'zaʼfaron' }, note: { en: '…', uz: '…' } }
```
`object` is a mesh or group that stands in the scene, or a function that makes one. Up to about 35 cm across. It must be an object of its own: a bowl that is merged into the stall cannot be lifted. `showing` tips it toward the eyes (radians). It is seen from 35 cm at double pixels, so give it real thickness and relief; `src/explore/props.js` has a glazed bowl, saffron and bread to start from.

### talk
```js
{ id: 'scholar', kind: 'talk', verb: 'talk', at: { x: -6.4, y: 1.55, z: 10.9 }, reach: 2.6,
  name: { en: 'the student', uz: 'talaba' },
  lines: [{ en: 'Peace be upon you.', uz: 'Assalomu alaykum.' }, …] }
```
`at` is the face of somebody who stands or sits there; `person` may name the spot. Two to four short lines. The person turns, looks at you and goes back to work afterwards.

### use
```js
{ id: 'bell', kind: 'use', verb: 'ring', at: { x, y, z }, name: …, note: …,
  async run(ctx, { reach, during, sound, wait }) {
    reach('right', { x, y, z }, { fingers: 'pinch' });
    await wait(0.5);
    sound('bell', { at: { x, y, z } });
    await during(1.5, (k, t) => { bell.rotation.z = 0.4 * Math.sin(t * 9) * (1 - k); });
  } }
```

### sit
```js
{ id: 'steps', kind: 'sit', verb: 'sit', at: { x: -3.2, y: 1.6, z: 0.95 }, heading: 0, name: …, note: … }
```
`at` is the surface you sit on, `heading` where you look first (0 looks toward +Z). With `lie: true` and `verb: 'lie'` you lie on your back and see the sky.

### go
```js
{ id: 'boat', kind: 'go', verb: 'board', at: …, to: { x, y, z, heading }, level: { minX, maxX, minZ, maxZ, y, solid: [] }, name: … }
...ladder(ctx, { id: 'scaffold', facing: 0, foot: { x, y, z }, top: { x, y, z }, level, up: { name, note }, down: { name } })
```
`level` is a floor with its own limits: inside it the walls on the ground below do not count, only the shapes in `solid`. Leave it out when `to` is ordinary ground. `ladder()` from `src/explore/ladder.js` makes both directions; `aside` is a better spot to step to at the top.

## What `run` can use
`reach(hand, point, { fingers, turn, contact, time })`, `hands.to(hand, pose, seconds)`, `hands.rest()`, `wait(s)`, `during(s, (share, seconds) => …)`, `until(test)`, `eachFrame(fn)` (returns a stop function), `sound(name, { at, level, rate })`, `turnTo(point, s)`, `caption({ title, text })`, `pressed()`, `vector({ x, y, z })`. Hands are `'left'`, `'right'` or, in `hands.to`, `'both'`; poses and fingers are listed in `src/explore/visitor/poses.js`. Everything stops by itself while a menu is open, so never use `setTimeout`.

## Ground and walls
- Floors are read from the place's own meshes: stairs up to 40 cm a step, plinths, roofs. Nothing has to be described. Transparent, instanced and skinned meshes and those with `userData.moves` are not floors, nor is a mesh that covers more than 0.2 km²: that is the land, which `heightAt` describes.
- Walls come from the same collision shapes as for the camel. `stops: 'camel'` marks a shape that only people may pass, such as a stair; `stops: 'foot'` one that only people meet, such as the walls behind it.
- `place.foot` is optional: `{ playable: { minX, maxX, minZ, maxZ }, start: { x, z, heading } }`. The first is a larger area for walkers, the second starts the place on foot.

## Find the right numbers
In the browser console, on foot: `__app.ctx.player.position`, `__app.ctx.explore.stand({ x, z, heading })`, `__app.ctx.explore.focus`. With the pointer over something:
```js
const { THREE, ctx } = __app, ray = new THREE.Raycaster();
addEventListener('click', (e) => { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), ctx.camera); console.log(ray.intersectObject(ctx.scene, true)[0]?.point); });
```

## Check it
```
node tools/explore/test.mjs samarkand            touches every thing with the real keys and prints what failed
node tools/explore/test.mjs samarkand --touch    the same with fingers on a phone screen
node tools/explore/visit.mjs shots/explore/name "place=samarkand&time=day" "go:saffron touch:saffron wait:3 shot"
```

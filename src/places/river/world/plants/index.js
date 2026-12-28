import * as THREE from 'three/webgpu';
import { KINDS, NAMES } from './kinds.js';
import { createPlantLight } from './light.js';
import { createPictures } from './pictures.js';
import { placePlants, TREES } from './place.js';
import { createReal } from './real.js';
import { createShade } from './shade.js';
import { trodden } from '../../../../game/jobs/grounds.js';

const CHUNK = 14;
/** Metres around the eye whose shadows matter: the low sun draws a reed's shadow out to thirty metres. */
const SHADE = 62;
/** Closer than this a plant has real leaves, by quality.detail. */
const CLOSE = { reed: [6, 9, 12], tamarisk: [8, 14, 18], turanga: [14, 22, 30] };
const closeFor = (name, detail) => CLOSE[name.replace(/[A-C]$/, '')]?.[detail] ?? 0;
/** Metres the eye moves, and how far it turns, before the plants are sorted again. */
const MOVED = 1.5,
  TURNED = 0.988;
/** The same for an eye in flight: much farther when it is quick, and a little more for each metre of height. */
const MOVED_QUICKLY = 4.5,
  MOVED_HIGH = 0.05;
/** Metres a frame from which an eye is quick. */
const QUICK = 0.25;

/** Squares of the map, so that only the plants in the nearest ones are looked at. */
function intoSquares(plants) {
  const squares = new Map();
  for (const p of plants) {
    const i = Math.floor(p.x / CHUNK),
      j = Math.floor(p.z / CHUNK),
      key = `${i} ${j}`;
    if (!squares.has(key)) squares.set(key, { list: [], x: (i + 0.5) * CHUNK, z: (j + 0.5) * CHUNK });
    squares.get(key).list.push(p);
  }
  return [...squares.values()];
}

/** All plants of the river bank: real leaves beside the visitor, crossed pictures farther off, single pictures at the horizon. */
export async function createPlants(ctx) {
  const map = await ctx.assets.texture('textures/river/plants.webp', { kind: 'color', repeat: false, large: true });
  map.flipY = false;
  const { detail } = ctx.quality,
    light = createPlantLight(ctx.sky),
    isTrodden = trodden(ctx.place.id),
    { near: all, far } = placePlants(),
    near = all.filter(({ x, z }) => !isTrodden(x, z, 0.5)),
    object = new THREE.Group();
  for (const p of [...near, ...far]) p.index = NAMES.indexOf(p.kind);

  const horizon = createPictures(map, far.length, light, { facing: true, soft: detail > 0 && ctx.isWebGPU });
  far.forEach((p, i) => horizon.write(i, p));
  horizon.done(far.length);
  const pictures = createPictures(map, near.length, light, { changing: true, soft: detail > 0 && ctx.isWebGPU });
  const bushes = near.filter((p) => !KINDS[p.kind].shade),
    casting = createPictures(map, bushes.length, light, { changing: true });
  casting.mesh.castShadow = true;
  const real = Object.fromEntries(NAMES.filter((n) => KINDS[n].near).map((name) => [name, createReal(name, light)]));
  const leaves = Object.values(real),
    shade = createShade(light);
  object.add(horizon.mesh, pictures.mesh, casting.mesh, shade.mesh, ...leaves.map((s) => s.mesh));

  const squares = intoSquares(near),
    closest = Math.max(...Object.values(CLOSE).map((c) => c[detail])) + CHUNK;
  const from = new THREE.Vector3(1e9, 0, 0),
    last = new THREE.Vector3(),
    look = new THREE.Vector3(),
    seen = new THREE.Vector3();
  const drawn = { main: 0, all: 0, cast: 0 };
  /** In front of the eye, with room to turn a little before the next sorting, and for what lies below an eye that looks down. */
  const ahead = (dx, dz, d, room) => dx * seen.x + dz * seen.z > 0.42 * d - room;

  function sort(eye) {
    from.copy(eye);
    seen.copy(look);
    const close = [];
    let n = 0,
      cast = 0;
    const high = Math.max(0, eye.y - 2);
    for (const s of [...leaves, shade]) s.clear();
    for (const square of squares) {
      const sx = square.x - eye.x,
        sz = square.z - eye.z,
        off = Math.hypot(sx, sz),
        shades = off < SHADE;
      const inView = ahead(sx, sz, off, CHUNK + high);
      if (!shades && !inView) continue;
      for (const p of square.list) {
        const kind = KINDS[p.kind],
          body = real[p.kind];
        if (shades && kind.shade) shade.add(p, kind.shade);
        else if (shades) casting.write(cast++, p);
        if (!inView) continue;
        const dx = p.x - eye.x,
          dz = p.z - eye.z,
          d = off < closest && body ? Math.hypot(dx, dz, high) : 1e9;
        // small shoots need no more than a picture a little sooner than tall ones
        const grown = d < closeFor(p.kind, detail) * Math.min(1, p.size + 0.5) && !body.full;
        if (!grown) pictures.write(n++, p);
        else {
          close.push(p);
          if (ahead(dx, dz, d, 3 + high)) body.add(p);
        }
      }
    }
    drawn.main = n;
    for (const p of close) pictures.write(n++, p);
    Object.assign(drawn, { all: n, cast });
    pictures.done(n);
    casting.done(cast);
    for (const s of [...leaves, shade]) s.done();
  }

  // the river's mirror makes do with pictures for every plant
  let mirrored = false;
  pictures.mesh.onBeforeRender = () => {
    pictures.mesh.geometry.instanceCount = mirrored ? drawn.all : drawn.main;
  };
  casting.mesh.onBeforeRender = (_renderer, _scene, camera) => {
    casting.mesh.geometry.instanceCount = camera.isOrthographicCamera ? drawn.cast : 0;
  };
  const show = (on) => {
    for (const s of leaves) s.mesh.visible = on;
  };

  return {
    object,
    parts: { shade: shade.mesh, pictures: pictures.mesh, real: leaves.map((s) => s.mesh) },
    mirror: {
      hide() {
        mirrored = true;
        show(false);
      },
      show() {
        mirrored = false;
        show(true);
      },
    },
    colliders: TREES.map((t) => ({ type: 'circle', x: t.x, z: t.z, r: 0.28 * t.size })),
    update() {
      light.update();
      ctx.camera.getWorldDirection(look).setY(0).normalize();
      const eye = ctx.camera.position,
        enough = (eye.distanceTo(last) > QUICK ? MOVED_QUICKLY : MOVED) + MOVED_HIGH * Math.max(0, eye.y);
      last.copy(eye);
      if (from.distanceTo(eye) > enough || look.dot(seen) < TURNED) sort(eye);
    },
  };
}

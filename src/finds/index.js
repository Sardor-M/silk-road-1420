import * as THREE from 'three/webgpu';
import { FIND_IDS, findText } from '../ui/text.js';
import { store } from '../ui/dom.js';
import { watchGuide } from '../ui/guided.js';
import { loadScenes } from './library.js';
import { createVisitor } from './visitor.js';
import { FINDS_OF } from './list.js';

const SEEN_FROM = 26; // metres at which a scene appears: a few pixels for small ones. Larger scenes say so themselves
const SHADOW_FROM = 16; // heads, birds and other loose parts throw a shadow only this near
const FACING = Math.cos(0.95); // roughly in view
const TOO_HIGH = 7; // metres above a scene from which nobody on the carpet would notice it
const TOO_FAST = 8; // metres a second on the carpet at which nobody would notice it either
const LEAVE = 14; // after riding this many metres away, a find may be shown again

/**
 * The small hidden scenes of one place, each with a caption, and a sparrow that is not counted. src/places/<id>/finds.js gives
 *   spots   { id: where it stands and the way it faces (0 looks toward +Z), and:
 *     solid   circles the camel cannot walk through: [x, z, radius] in the find's own space
 *     near    distance at which it is noticed (default 5.6)
 *     seen    metres from which it is drawn (default above)
 *     floor   (ctx, x, z) => height it stands on, where that is not ctx.heightAt
 *     raise   metres above that
 *     fixed   never nudged out of other modules' walls }
 *   moves   { id: (parts, t, d) => what moves, with the time in seconds and the rider's distance in metres }
 *           Small angles on purpose: these are things you notice, not machines.
 * The texts are in src/ui/text.js, the models come from tools/finds.
 */
export async function createFinds(ctx, spots, moves) {
  const object = new THREE.Group();
  object.name = 'finds';
  const scenes = await loadScenes(ctx.assets, ctx.place.id);
  const colliders = [],
    finds = [];

  for (const id of FINDS_OF[ctx.place.id]) {
    const scene = scenes[id],
      spot = spots[id];
    if (!scene || !spot) {
      console.warn(`[finds] ${id} has no model or spot`);
      continue;
    }
    const { group, parts } = scene,
      at = new THREE.Vector3(spot.x, 0, spot.z);
    // walls and stalls belong to other modules and may have moved: step out of them rather than stand inside
    if (!spot.fixed) ctx.collision.resolve(at, 0.25);
    at.y = (spot.floor ? spot.floor(ctx, at.x, at.z) : ctx.heightAt(at.x, at.z)) + (spot.raise || 0);
    group.position.copy(at);
    group.rotation.y = spot.heading;
    object.add(group);
    const s = Math.sin(spot.heading),
      c = Math.cos(spot.heading);
    for (const [x, z, r] of spot.solid || []) colliders.push({ type: 'circle', x: at.x + x * c + z * s, z: at.z - x * s + z * c, r });
    finds.push({
      id,
      at,
      parts,
      group,
      move: moves[id],
      near: spot.near || 5.6,
      told: false,
      reach: spot.seen || SEEN_FROM,
      loose: Object.values(parts).slice(1),
      seed: finds.length * 3.7,
    });
  }

  let found = new Set(store.get('found', []).filter((id) => FIND_IDS.includes(id)));
  ctx.events.on('forget', () => {
    found = new Set();
    store.set('found', []);
    finds.forEach((f) => {
      f.told = false;
    });
  });

  function tell(f) {
    f.told = true;
    const again = found.has(f.id);
    if (!again) {
      found.add(f.id);
      store.set('found', [...found]);
    }
    ctx.events.emit('find', { id: f.id, ...findText(f.id), count: found.size, total: FIND_IDS.length, again });
  }

  /** On the guided flight, or too fast to see anything small. */
  const guided = watchGuide(ctx);
  function passing() {
    return guided() || (ctx.carpet?.state === 'flying' && ctx.player.speed > TOO_FAST);
  }

  object.add(scenes.visitor.group);
  const visitor = createVisitor(ctx, scenes.visitor);

  // drawn once while loading, so that nothing has to be prepared in the middle of the ride
  let warm = 0;
  const everywhere = (on) =>
    object.traverse((o) => {
      if (o.isMesh) o.frustumCulled = !on;
    });
  function warmUp() {
    if (warm === 0) everywhere(true);
    if (++warm === 4) everywhere(false);
    return warm < 4;
  }

  function update(dt, t) {
    if (warm < 4 && warmUp()) return;
    const eye = ctx.camera.position,
      rider = ctx.player;
    let best = null,
      bestDistance = Infinity;
    for (const f of finds) {
      f.group.visible = f.at.distanceToSquared(eye) < f.reach ** 2;
      if (!f.group.visible || !rider) continue;
      const close = f.at.distanceToSquared(eye) < SHADOW_FROM ** 2;
      if (close !== f.close) {
        f.close = close;
        for (const part of f.loose) part.castShadow = close;
      }
      const dx = f.at.x - rider.position.x,
        dz = f.at.z - rider.position.z,
        d = Math.hypot(dx, dz);
      f.move?.(f.parts, t + f.seed, d);
      if (f.told) {
        if (d > Math.max(LEAVE, f.near + 5)) f.told = false;
        continue;
      }
      const look = rider.heading + ctx.input.state.lookX,
        facing = (dx * Math.sin(look) + dz * Math.cos(look)) / (d || 1);
      if (eye.y - f.at.y < TOO_HIGH && d < f.near && d < bestDistance && (facing > FACING || d < 1.8)) {
        best = f;
        bestDistance = d;
      }
    }
    if (best && !ctx.paused && !passing()) tell(best);
    visitor.update(dt, t);
  }

  return { object, colliders, update, places: finds.map(({ id, at }) => ({ id, x: at.x, y: at.y, z: at.z })), visitor };
}

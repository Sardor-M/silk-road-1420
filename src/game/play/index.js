import { patiently } from '../../core/download.js';
import { say } from '../../explore/words.js';
import { addStreetLight } from '../../actors/camel/streetlight.js';
import { createPanel } from './panel.js';
import { createPointer } from './pointer.js';
import { ABOUT } from './about.js';
import { beastsOf } from './beasts.js';

const MAKE = {
  kite: () => import('./kite.js'),
  stick: () => import('./stick.js'),
  wrestling: () => import('./wrestling.js'),
  pebbles: () => import('./pebbles.js'),
  bones: () => import('./bones.js'),
  rope: () => import('./rope.js'),
  archery: () => import('./archery.js'),
  stones: () => import('./stones.js'),
  cap: () => import('./cap.js'),
  rams: () => import('./rams.js'),
  roosters: () => import('./roosters.js'),
};
const WITH_BEASTS = new Set(['rams', 'roosters']);
export const PRIZE = [0, 15, 25, 40],
  AGAIN = 4; // tanga for a bronze, silver and gold result, and for one that is no better than before
const ARRIVE = 1.3; // seconds the camera takes to the game and back

const smooth = (k) => {
  const t = Math.max(0, Math.min(1, k));
  return t * t * (3 - 2 * t);
};

/**
 * One traditional game, see docs/GAME.md. A game is a module with create(stage), which gives
 * { object, colliders?, idle(dt)?, begin(options), update(dt), leave()?, view(camera) }.
 * extras: the people around it. pointer and panel are shared by all games of a place.
 */
async function createPlay(ctx, { cast, hero, plan, persons, extras, pointer, panel, save, hear }) {
  const { THREE, camera } = ctx,
    about = ABOUT[plan.id],
    sin = Math.sin(plan.heading),
    cos = Math.cos(plan.heading),
    [ox, oz] = plan.at;
  const was = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: 58 };
  let phase = null,
    game = null,
    arrive = 0,
    done = null,
    medal = 0,
    lit = false,
    clock = 0;

  const stage = {
    ctx,
    THREE,
    cast,
    pointer,
    extras,
    about,
    host: persons[plan.host],
    get hero() {
      return stage.figure;
    },
    figure: null,
    heading: plan.heading,
    ground: (x, z) => ctx.heightAt(x, z),
    /** From the game's own ground plan (z ahead, x to the left) to the world. */
    spot(x, z, up = 0, out = new THREE.Vector3()) {
      const wx = ox + x * cos + z * sin,
        wz = oz + z * cos - x * sin;
      return out.set(wx, ctx.heightAt(wx, wz) + up, wz);
    },
    /** Puts somebody on the game's ground, looking (in its own plan) toward `heading`. */
    place(p, x, z, heading = 0) {
      const at = stage.spot(x, z);
      cast.place(p, at.x, at.z, plan.heading + heading);
    },
    sound(name, options = {}) {
      ctx.explore.tools.sound(name, { at: stage.spot(0, 0, 1), level: 1.6, ...options });
    },
    word: (key, ...values) => {
      const it = about.words[key];
      return typeof it === 'function' ? say(it(...values)) : say(it);
    },
    show: (...args) => panel.score(...args),
    hint: (...args) => panel.hint(...args),
    call: (...args) => panel.call(...args),
    get slot() {
      return panel.slot;
    },
    project(at) {
      const v = at.clone().project(camera);
      return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight, ahead: v.z < 1 };
    },
    /** medal: 0 for a lost game, then bronze, silver and gold. */
    finish(result) {
      if (phase !== 'on') return;
      phase = 'over';
      medal = result.medal;
      const best = save.state.games[plan.id] ?? 0,
        better = medal > best,
        prize = medal ? (better ? PRIZE[medal] - PRIZE[best] : AGAIN) : 0;
      if (better) save.state.games[plan.id] = medal;
      else save.state.games[plan.id] = best;
      save.keep();
      if (prize) hear.pay(prize, better ? 12 * (medal - best) : 2);
      stage.sound(medal ? 'smallbell' : 'wood', { level: 2 });
      panel.over({ line: result.line, medal, prize, fact: say(about.fact), again: () => start({}), leave });
    },
  };
  game = await (await patiently(MAKE[plan.id])).create(stage);
  game.object.name = `play-${plan.id}`;
  game.object.traverse((o) => {
    o.userData.moves = true;
  });
  if (game.colliders) ctx.collision.add(game.colliders);

  /** The view belongs to the game; it glides there from wherever you were. */
  function see(dt) {
    if (!phase) return;
    arrive = Math.min(1, arrive + dt / ARRIVE);
    game.view(camera, dt);
    const fov = game.fov ?? 50,
      k = smooth(arrive);
    if (k < 1) {
      camera.position.lerpVectors(was.position, camera.position, k);
      camera.quaternion.slerpQuaternions(was.quaternion, camera.quaternion, k);
    }
    const next = was.fov + (fov - was.fov) * k;
    if (Math.abs(camera.fov - next) > 0.01) {
      camera.fov = next;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }
  /** A camel that stands in the way waits beside the game. */
  function makeRoom() {
    const { position } = ctx.rider.state;
    if (Math.hypot(position.x - ox, position.z - oz) > plan.room) return;
    const at = stage.spot(...plan.park);
    ctx.collision.resolve(at, 1);
    position.set(at.x, ctx.heightAt(at.x, at.z), at.z);
  }

  function open() {
    if (phase || ctx.explore.mode === 'busy') return; // getting on or off comes first
    Object.assign(was, { fov: camera.fov });
    was.position.copy(camera.position);
    was.quaternion.copy(camera.quaternion);
    ctx.input.unlock();
    void ctx.explore.perform(
      () =>
        new Promise((resolve) => {
          done = resolve;
        }),
    );
    ctx.explore.away = true;
    makeRoom();
    phase = 'asked';
    arrive = 0;
    clock = 0;
    stage.figure = hero.lend();
    game.arrive?.();
    ctx.view = see;
    pointer.on(true);
    document.getElementById('ui').classList.add('at-play');
    panel.ask({ about, start, leave });
  }
  function start(options) {
    phase = 'on';
    clock = 0;
    pointer.clear();
    panel.play(leave);
    game.begin(options);
  }
  function leave() {
    if (!phase) return;
    phase = null;
    game.leave?.();
    for (const p of [stage.figure, stage.host, ...extras]) if (p) p.act = null;
    cast.hide(stage.figure);
    stage.figure = null;
    ctx.view = null;
    ctx.explore.away = false;
    pointer.on(false);
    panel.close();
    document.getElementById('ui').classList.remove('at-play');
    camera.fov = was.fov;
    camera.updateProjectionMatrix();
    ctx.explore.glide(ARRIVE * 0.7);
    done(false);
  }

  return {
    object: game.object,
    about,
    plan,
    stage,
    game,
    open,
    start,
    leave,
    get on() {
      return !!phase;
    },
    get phase() {
      return phase;
    },
    settle() {
      game.settle?.();
    },
    update(dt) {
      const light = ctx.local?.light;
      if (light && !lit) {
        lit = true;
        new Set(game.lights ?? []).forEach((material) => addStreetLight(material, light));
      }
      clock += dt;
      if (phase) {
        game.update(dt, phase, clock);
        pointer.after();
      } else game.idle?.(dt);
    },
  };
}

/** All traditional games of a place. One is played at a time; what is said about a game goes for that one, or for the first. */
export async function createPlays(ctx, { cast, plans, ...rest }) {
  const pointer = createPointer(),
    panel = createPanel(ctx, { pointer }),
    object = new ctx.THREE.Group();
  let seats = 0;
  const all = await Promise.all(
    plans.map((plan) => {
      const extras = cast.extras.slice(seats, (seats += plan.audience.length));
      return createPlay(ctx, { cast, plan, extras, pointer, panel, ...rest });
    }),
  );
  const beasts = plans.some(({ id }) => WITH_BEASTS.has(id)) ? await beastsOf(ctx) : null;
  if (beasts) object.add(beasts.object);
  let last = all[0];
  object.name = 'traditional games';
  object.add(...all.map((it) => it.object));
  const of = (host) => all.find((it) => it.plan.host === host);

  return {
    object,
    element: panel.element,
    all,
    of,
    /** host: whoever invites to the game. */
    open(host = last.plan.host) {
      if (last.on) return;
      last = of(host);
      last.open();
    },
    start: (options) => last.start(options),
    leave: () => last.leave(),
    translate: panel.translate,
    get plan() {
      return last.plan;
    },
    get stage() {
      return last.stage;
    },
    get game() {
      return last.game;
    },
    get on() {
      return last.on;
    },
    get phase() {
      return last.phase;
    },
    /** Whether a game moves this person now. */
    moves: (host) => last.on && last.plan.host === host,
    settle() {
      for (const it of all) it.settle();
    },
    update(dt) {
      for (const it of all) it.update(dt);
      beasts?.draw();
    },
  };
}

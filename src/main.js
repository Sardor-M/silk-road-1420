import * as THREE from 'three/webgpu';
import { page, params } from './core/params.js';
import { Lost, patiently } from './core/download.js';
import { createEvents } from './core/events.js';
import { forgetCopies } from './core/copies.js';
import { createRenderer } from './core/renderer.js';
import { QUALITY, pickQuality } from './core/quality.js';
import { createLamps } from './core/lamps.js';
import { createAssets } from './core/assets.js';
import { createPicture } from './core/picture/index.js';
import { createPace } from './core/picture/pace.js';
import { createSky } from './sky/index.js';
import { TIME_ORDER } from './sky/times.js';
import { openPlace, nextPlace } from './places/index.js';
import { createCollision } from './ride/collision.js';
import { createInput } from './ride/input.js';
import { createRider } from './ride/rider.js';
import { createCameraRig } from './ride/camera.js';
import { currentAtlas } from './atlas/current.js';
import { createArrival } from './atlas/arrival.js';
import { buildAside } from './atlas/aside.js';
import { showFailed } from './ui/failed.js';

/** Parts that every place shares. A place adds its own; see src/places. */
const SHARED = {
  camel: () => import('./actors/camel/index.js'),
  people: () => import('./actors/people/index.js'),
  explore: () => import('./explore/index.js'),
  carpet: () => import('./carpet/index.js'),
  game: () => import('./game/index.js'),
  audio: () => import('./audio/index.js'),
  ui: () => import('./ui/index.js'),
};
/** These load one after the other: the ground gives heights and the tiles give materials. Finds need everything standing. */
const FIRST = ['tiles', 'landscape', 'world'],
  LAST = ['finds'];
/** Without these there is nothing to see or to press. Any other part may break, and the ride goes on without it. */
const NEEDED = [...FIRST, 'ui'];

async function start() {
  const canvas = document.getElementById('view');
  const place = await openPlace(params.place),
    layout = place.layout;
  const modules = { ...place.modules, ...SHARED };
  const events = createEvents();
  let stopped = false;
  const onStopped = () => {
    stopped = true;
    events.emit('stopped');
    currentAtlas()?.remove?.();
    showFailed({ stopped });
  };
  const { renderer, isWebGPU, gpu } = await createRenderer(canvas, { webgl: params.webgl, onStopped });
  // Browsers keep a left page for the Back button, and all its pictures with it. Give the graphics memory back at once.
  addEventListener('pagehide', () => {
    void renderer.setAnimationLoop(null);
    renderer.backend.device?.destroy();
  });
  addEventListener('pageshow', (e) => {
    if (e.persisted) page.location.reload();
  });
  const forget = forgetCopies(renderer);
  const qualityName = pickQuality(params.quality, { isWebGPU, gpu });
  const quality = QUALITY[qualityName];
  const density = () => Math.min(devicePixelRatio, quality.pixelRatio);
  renderer.setPixelRatio(density());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(params.fov, innerWidth / innerHeight, 0.12, 12000);
  scene.add(camera);

  const ctx = {
    THREE,
    renderer,
    scene,
    camera,
    events,
    params,
    quality,
    qualityName,
    isWebGPU,
    place,
    layout,
    lamps: createLamps(scene, { isWebGPU }),
    assets: createAssets({
      frugal: qualityName === 'low' && isWebGPU, // WebGL cannot turn such pictures the right way up
      onProgress: (done, total) => events.emit('progress', { done, total }),
    }),
    collision: createCollision(layout.playable),
    heightAt: () => 0,
    modules: {},
    /** The module that says where people belong and how the place is lit: spots, paths, light. */
    get local() {
      return this.modules[place.scene];
    },
    player: null,
  };
  ctx.sky = createSky(ctx);
  ctx.input = createInput(canvas, events);

  const wanted = (name) => !params.only || params.only.includes(name);
  async function load(name) {
    if (!wanted(name)) return;
    try {
      const mod = await patiently(modules[name]);
      const made = await mod.create(ctx);
      ctx.modules[name] = made;
      if (made?.object) scene.add(made.object);
      if (made?.colliders) ctx.collision.add(made.colliders);
      if (made?.heightAt) ctx.heightAt = made.heightAt;
      events.emit('loaded', name);
    } catch (error) {
      console.error(`[module ${name}] failed`, error);
      (window.__errors ??= []).push(`${name}: ${error.stack || error}`);
      // a part that is only half there is worse than the question whether to try again
      if (error instanceof Lost || NEEDED.includes(name) || name === place.scene) throw error;
    }
  }

  if (params.hud) await load('ui');
  ctx.sky.setTime(params.time || place.time, { instant: true });
  const own = Object.keys(place.modules);
  for (const name of FIRST) if (own.includes(name)) await load(name);
  await Promise.all([...own.filter((n) => !FIRST.includes(n) && !LAST.includes(n)), 'camel', 'people', 'explore', 'carpet'].map(load));
  for (const name of LAST) if (own.includes(name)) await load(name);
  // the guide of the tour needs the whole picture, and scripts that ride by themselves need no work
  if (params.hud && !params.cam && !params.tour && !params.inside && (!params.bot || params.game)) await load('game');
  if (params.hud) await load('audio');

  const heightAt = (x, z) => ctx.heightAt(x, z);
  const rider = createRider({ input: ctx.input, collision: ctx.collision, heightAt, start: layout.start });
  const rig = createCameraRig({ camera, input: ctx.input, collision: ctx.collision, heightAt, baseFov: params.fov });
  ctx.player = rider.state;
  ctx.rider = rider;
  ctx.rig = rig;
  if (params.hud && !params.cam && !params.bot) ctx.arrival = createArrival(ctx);

  events.on('action', (action) => {
    if (action === 'view' && ctx.player === rider.state) events.emit('view', rig.toggle());
    if (action === 'time') ctx.sky.setTime(TIME_ORDER[(TIME_ORDER.indexOf(ctx.sky.time) + 1) % TIME_ORDER.length]);
  });

  if (params.cam) {
    camera.position.fromArray(params.cam);
    camera.lookAt(new THREE.Vector3().fromArray(params.cam, 3));
  }

  const picture = createPicture(ctx);
  let screenDensity = devicePixelRatio;
  const resize = () => {
    screenDensity = devicePixelRatio;
    picture.setDensity(density());
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    picture.setScale(picture.scale);
  };
  addEventListener('resize', resize);
  resize();
  const pace = createPace({ renderer, scale: quality.scale, onScale: picture.setScale, memory: `${place.id}.${qualityName}` });
  ctx.picture = {
    get scale() {
      return pace.scale;
    },
    get density() {
      return picture.density;
    },
  };

  const order = Object.keys(modules);
  const { exit } = layout,
    next = nextPlace(place.id);
  let leaving = false;
  /** Riding through the exit ends this place. The interface shows the route map and opens the next one. */
  function watchExit() {
    if (
      leaving ||
      !exit ||
      !next ||
      ctx.player.flying ||
      Math.hypot(ctx.player.position.x - exit.x, ctx.player.position.z - exit.z) > exit.r
    )
      return;
    leaving = true;
    events.emit('leave', { from: place.id, to: next });
  }
  let last = performance.now(),
    t = 0,
    frames = 0;
  const stats = { fps: 0, ms: 0 };
  let acc = 0,
    accFrames = 0;
  const aside = ctx.arrival && buildAside(renderer);
  function frame(now) {
    if (stopped) return;
    // a window that moves to another screen may keep its size, and then nobody reports it
    if (devicePixelRatio !== screenDensity) resize();
    if (ctx.asleep || aside?.rests(now) || !pace.due(now)) return; // asleep: the map still covers the place and needs the graphics card
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const step = params.freeze === null ? dt : t < params.freeze ? Math.min(1 / 60, params.freeze - t) : 0;
    t += step;
    ctx.input.update(step, ctx.paused);
    const { explore, carpet } = ctx.modules;
    if (!ctx.paused) rider.update(step, ctx.drive || explore?.drive || ctx.input.state);
    explore?.move(step);
    carpet?.move(step);
    watchExit();
    ctx.modules.camel?.setPlayer?.(rider.state, step);
    if (!params.cam) {
      if (ctx.player.flying) carpet.see(step);
      else if (!ctx.player.onFoot) rig.update(step, rider.state, ctx.modules.camel?.seat);
      explore?.see(step);
      ctx.view?.(step);
      ctx.arrival?.update(step);
    }
    camera.updateMatrixWorld();
    ctx.sky.update(step);
    for (const name of order) ctx.modules[name]?.update?.(step, t);
    ctx.lamps.update(step, t, camera);
    picture.render();
    forget(scene);
    if (!aside || aside.done) pace.drawn();

    acc += dt;
    accFrames++;
    frames++;
    if (acc >= 1) {
      stats.fps = Math.round(accFrames / acc);
      acc = accFrames = 0;
    }
    window.__frames = frames;
  }
  void renderer.setAnimationLoop(frame);

  window.__app = { ctx, rider, rig, stats, renderer, THREE };
  // The first frames build every shader, which can take seconds. Only a scene that already runs smoothly is ready.
  await new Promise((done) => {
    let smooth = 0,
      before = performance.now(),
      wait = 0;
    const look = (now) => {
      if (aside && !aside.done) {
        // every view of the way down has been drawn at least twice, and nothing is being built any more
        if (frames >= 12 && !aside.busy) {
          aside.finish();
          frames = 0;
        }
        requestAnimationFrame(look);
        return;
      }
      smooth = frames > 2 && now - before < 90 ? smooth + 1 : 0;
      before = now;
      if (smooth >= 6 || (wait += 1) > 150) done();
      else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  if (stopped) return;
  events.emit('ready', { quality: qualityName });
  window.__ready = true;
}

start().catch((error) => {
  console.error(error);
  (window.__errors ??= []).push(String(error.stack || error));
  currentAtlas()?.remove?.();
  showFailed({ lost: error instanceof Lost });
});

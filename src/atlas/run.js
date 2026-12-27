import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { createDissolve, createSky, createVeil } from './air.js';
import { createBirds } from './birds.js';
import { createClouds } from './clouds.js';
import { smooth } from './flights.js';
import { createJourney } from './journey.js';
import { createLand } from './land.js';
import { createLight } from './light.js';
import { createLoader } from './load.js';
import { noiseTexture } from './noise.js';
import { createOverlay } from './overlay.js';
import { createLines } from './ribbons.js';
import { ROAD_LINE } from './road.js';
import { createSigns } from './signs.js';
import { createView } from './view.js';

/** Seconds a place has to be pointed at before its pictures are fetched. */
const DWELL = 0.25;
/** Seconds between two reports to whoever makes the sound. */
const AIR_EVERY = 0.1;

const mix = (a, b, k) => a + (b - a) * k;

async function loadFonts(urls) {
  if (typeof FontFace === 'undefined') return;
  const fonts = globalThis.fonts ?? document.fonts;
  await Promise.allSettled(
    urls.map(async (url) => {
      const face = new FontFace('Amiri', `url(${url})`);
      await face.load();
      fonts.add(face);
    }),
  );
}

async function createRenderer(canvas, forceWebGL, onLost) {
  const renderer = new THREE.WebGPURenderer({
    canvas,
    antialias: true,
    alpha: true,
    forceWebGL,
    powerPreference: 'high-performance',
  });
  await renderer.init();
  // every material writes finished screen colours, so that the last clouds can lie over the place without a change of tone
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0x000000, 0);
  renderer.onDeviceLost = ({ message }) => onLost(message);
  return renderer;
}

/**
 * Runs the map on whatever thread this is.
 *   options: { folder, fonts, size, light, webgl, calm, language, names, start }
 *   start:   { kind: 'map' } from high above, { kind: 'back', from } up out of a place, { kind: 'road', from, to, days }
 *   tell(name, data): 'loading' (files so far and in all), 'ready', 'spots', 'looks' (far, gliding), 'air' (for the sound),
 *                     'over' (nothing is seen of the last place), 'covered' (by clouds), 'opened' (the next place begins to
 *                     show), 'gone' (only the place is seen, with the pace it kept)
 * After 'gone' it rests until `travel`.
 * Returns the calls the page may make.
 */
export async function runAtlas(canvas, options, tell) {
  const { light: frugal, calm, start } = options;
  let files = 0,
    arrived = 0,
    told = 0;
  const loader = createLoader(options.folder, () => {
    if (performance.now() - told < 200) return;
    told = performance.now();
    tell('loading', { arrived, files });
  });
  const counted =
    (get) =>
    async (...given) => {
      files++;
      const got = await get(...given);
      arrived++;
      tell('loading', { arrived, files });
      return got;
    };
  const load = Object.fromEntries(Object.entries(loader).map(([name, get]) => [name, counted(get)]));
  const [renderer, lines] = await Promise.all([
    createRenderer(canvas, options.webgl, (reason) => tell('failed', `the graphics chip has stopped: ${reason}`)),
    load.json('lines.json'),
    loadFonts(options.fonts),
  ]);

  const scene = new THREE.Scene(),
    screen = uniform(new THREE.Vector2()),
    clock = uniform(0);
  const view = createView(),
    light = createLight(),
    noise = noiseTexture();
  const clouds = createClouds(noise, light, { steps: frugal ? 6 : 11 }),
    sky = createSky(light);
  const veil = createVeil(noise, light),
    dissolve = createDissolve(noise),
    birds = createBirds(light);
  const ratioOf = (density) => Math.min(density, frugal ? 1.75 : 2);
  function resize(width, height, density) {
    renderer.setPixelRatio(ratioOf(density));
    renderer.setSize(width, height, false);
    screen.value.set(width, height);
    view.resize(width, height);
    veil.u.aspect.value = birds.u.aspect.value = dissolve.u.aspect.value = width / height;
  }
  resize(...options.size);

  const ground = await createLand({ load, frugal, light, clouds, renderer }),
    { uniforms: land, heightAt } = ground;
  const ribbons = createLines({ road: ROAD_LINE, border: lines.border, others: lines.others, heightAt, land, screen });
  const world = [...ground.meshes, sky.mesh, clouds.mesh, ribbons.others.mesh, ribbons.ours.mesh, ribbons.old.mesh];
  scene.add(...world, birds.mesh, dissolve.mesh, veil.mesh);
  const signs = createSigns({
    overlay: createOverlay(scene, screen),
    clock,
    view,
    heightAt,
    land,
    cities: lines.cities,
    ratio: ratioOf(options.size[2]),
  });
  signs.write(options.language, options.names);

  const journey = createJourney({ view, ground, light, clouds, veil, birds, dissolve, start, calm, tell }),
    { state } = journey;
  let pace = { frames: 0, late: 0, worst: 0 };

  const sent = {};
  let sinceAir = 0;
  function tellNews(name, news) {
    const text = JSON.stringify(news);
    if (text !== sent[name]) tell(name, news);
    sent[name] = text;
  }

  let hovered = null,
    pointed = 0;
  function step(dt) {
    clock.value += dt;
    birds.u.time.value += dt;
    clouds.u.wind.value.x += dt * 0.55;
    clouds.u.wind.value.y += dt * 0.16;
    if (hovered && pointed < DWELL && (pointed += dt) >= DWELL) journey.lay(hovered);
    view.rise(dt);
    journey.step(dt);

    const high = view.now.distance,
      today = smooth(1500, 1950, state.year),
      modern = today * smooth(40, 120, high);
    const far = smooth(view.overview().distance * 1.3, view.country().distance * 0.86, high);
    land.relief.value = mix(1.2, 1.65, smooth(20, 300, high));
    land.grain.value = 0.34 * smooth(90, 12, high);
    land.framed.value = clouds.u.whole.value = far * today;
    clouds.u.strength.value = smooth(4, 24, view.height);
    ribbons.old.u.time.value = clock.value;
    ribbons.old.u.strength.value = smooth(14, 60, high) * mix(1, 0.8, far);
    ribbons.old.u.width.value = mix(17, 9, far);
    ribbons.ours.u.strength.value = ribbons.ours.base * modern;
    ribbons.ours.u.width.value = mix(2.1, 2.9, far);
    ribbons.others.u.strength.value = ribbons.others.base * modern * mix(1, 0.6, far);
    sky.update(view.camera);

    const flying = state.kind === 'flight' && !state.rising && state.id;
    const spots = signs.draw(dt, {
      free: state.kind === 'free' && state.revealed,
      flying,
      hovered,
      settled: state.settled,
      high,
      far,
      today,
    });
    signs.drawYear(state.year, journey.yearSeen);
    dissolve.mesh.visible = dissolve.u.shown.value < 1;
    dissolve.u.phase.value += dt * 0.012;
    renderer.render(scene, view.camera);
    tellNews('spots', spots);
    tellNews('looks', { far: far > 0.5, introducing: journey.introducing });
    if ((sinceAir += dt) >= AIR_EVERY) {
      sinceAir = 0;
      const { kind, year } = state;
      tellNews('air', { kind, year: Math.round(year), high: Math.round(high), veil: Number(veil.u.amount.value.toFixed(2)) });
    }
    if (!state.done) return;
    running = false;
    tell('gone', { ...pace, worst: Math.round(pace.worst) });
  }

  // everything the flight will show is drawn once now, so that no shader has to be built on the way
  signs.warm();
  veil.u.amount.value = 0.5;
  birds.u.strength.value = 0.01;
  dissolve.u.shown.value = 0.5;
  if (start.kind !== 'map') await Promise.allSettled([ground.region]);
  view.place(view.now);
  sky.update(view.camera);
  await renderer.compileAsync(scene, view.camera);
  veil.u.amount.value = start.kind === 'map' || calm ? 0 : 1;
  birds.u.strength.value = 0;
  dissolve.u.shown.value = 1;
  ground.settle();
  renderer.render(scene, view.camera);

  const nextFrame = globalThis.requestAnimationFrame ?? ((draw) => setTimeout(() => draw(performance.now()), 16));
  let running = true,
    last = performance.now();
  function frame(now) {
    if (!running) return;
    const wait = now - last;
    last = now;
    if (++pace.frames > 4) {
      pace.worst = Math.max(pace.worst, wait);
      if (wait > 34) pace.late++;
    }
    step(Math.min(0.06, Math.max(0, wait / 1000)));
    nextFrame(frame);
  }
  nextFrame(frame);
  tell('ready');

  function travel(plan) {
    journey.travel(plan);
    if (running) return;
    running = true;
    pace = { frames: 0, late: 0, worst: 0 };
    last = performance.now();
    nextFrame(frame);
  }

  const { choose, settle, reveal, look, hand, skip, open } = journey;
  return {
    resize,
    choose,
    travel,
    settle,
    reveal,
    look,
    hand,
    skip,
    open,
    write: signs.write,
    lift: view.lift,
    hover(id) {
      hovered = id;
      pointed = 0;
    },
    stop() {
      running = false;
      void renderer.dispose();
    },
  };
}

import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { SunShadow, evenFilter } from '../core/picture/shadows.js';
import { skyColor } from './dome.js';
import { TIMES } from './times.js';

const DEG = Math.PI / 180;
const QUICK = 5; // seconds for a change of the hour that somebody asked for
const KEYS = ['sunColor', 'zenith', 'horizon', 'glow', 'ground', 'cloud', 'fog', 'shade'];
const NUMS = ['sunIntensity', 'glowPower', 'stars', 'cloudAmount', 'skyIntensity', 'fogDensity', 'exposure', 'lamps', 'fill'];
/** Colour of dry earth and mud walls, and how much of the land around lies in the sun. */
const EARTH = [0.34, 0.26, 0.18],
  SUNLIT = 0.4;

/** compass azimuth (0 north, 90 east) + elevation -> direction. North is +X, east is +Z. */
export function sunDirection({ azimuth, elevation }, out = new THREE.Vector3()) {
  const a = azimuth * DEG,
    e = elevation * DEG;
  return out.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
}

/**
 * three.js draws the shadow maps in the middle of drawing the first lit object, which may upset one that changes with the
 * camera (its number of copies, for example). This triangle without area goes first in every pass and takes that place.
 */
function shadowStarter() {
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertNodeMaterial());
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.renderOrder = -20;
  return mesh;
}

/** Sky dome, sun or moon, shadows, reflected light, haze and exposure. */
export function createSky({ scene, renderer, camera, quality, lamps, events, isWebGPU, place }) {
  /** The four hours, with whatever this place changes about them (place.sky). */
  const hours = Object.fromEntries(Object.entries(TIMES).map(([key, T]) => [key, { ...T, ...place?.sky?.[key] }]));
  const u = {
    sunDir: uniform(new THREE.Vector3(0, 1, 0)),
    sunColor: uniform(new THREE.Color()),
    zenith: uniform(new THREE.Color()),
    horizon: uniform(new THREE.Color()),
    glow: uniform(new THREE.Color()),
    ground: uniform(new THREE.Color()),
    cloud: uniform(new THREE.Color()),
    glowPower: uniform(1),
    stars: uniform(0),
    cloudAmount: uniform(0.5),
    skyIntensity: uniform(1),
    disc: uniform(1),
    pale: uniform(0),
  };

  const domeMaterial = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  domeMaterial.colorNode = skyColor(u);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 32), domeMaterial);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  scene.add(dome);

  // the same sky, drawn once into a small cube for reflections and soft light
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), domeMaterial));
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envTarget = null;
  function refreshEnvironment() {
    const disc = u.disc.value,
      height = Math.max(0, u.sunDir.value.y);
    u.disc.value = 0;
    u.pale.value = 0.5;
    // sunlight that the earth throws back up is most of the light in the shade of a wall
    const bounced = EARTH.map((c, i) => now.ground[i] + (c * SUNLIT * now.sunColor[i] * now.sunIntensity * height) / Math.PI);
    u.ground.value.setRGB(...bounced);
    for (const key of ['zenith', 'horizon']) u[key].value.setRGB(...now[key].map((c, i) => c + now.shade[i]));
    // into the same texture each time: a new one would rebuild every material
    const next = pmrem.fromScene(envScene, 0.02, 0.1, 100, { renderTarget: envTarget });
    u.disc.value = disc;
    u.pale.value = 0;
    for (const key of ['zenith', 'horizon', 'ground']) u[key].value.setRGB(...now[key]);
    scene.environment = next.texture;
    envTarget = next;
  }

  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 420;
  if (isWebGPU) {
    const { cascades, softShadows: soft, temporal } = quality;
    sun.shadow.shadowNode = new SunShadow(sun, { cascades, reach: 170, soft, even: !temporal });
  } else {
    sun.shadow.filterNode = evenFilter;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.05;
    Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60 });
  }
  scene.add(sun, sun.target, shadowStarter());

  scene.fog = new THREE.FogExp2(0x888888, 0.001);

  // current values, blended toward the target time of day
  const now = {};
  /** dust 0..1 closes the view in and hides the sun; wind 0..1 is read by cloth, plants and sound. */
  const weather = { dust: 0, wind: 0.3, color: [0.42, 0.27, 0.15] };
  let stale = false;
  let from = null,
    to = null,
    k = 1,
    name = null;
  const lerp = (a, b, x) => a + (b - a) * x;
  const read = (T) => ({ ...T, az: T.sun.azimuth, el: T.sun.elevation, moon: T.stars > 0.8, dim: 1 });
  // the sun and moon swap places at the darkest point rather than sweeping across the sky
  const source = () => (k < 0.5 ? from : to);
  const dip = () => (from === to ? 1 : k < 0.5 ? from.dim * (1 - 2 * k) : 2 * k - 1);
  const blend = (into) => {
    for (const key of KEYS) into[key] = from[key].map((v, i) => lerp(v, to[key][i], k));
    for (const key of NUMS) into[key] = lerp(from[key], to[key], k);
    return into;
  };
  /** What the sky looks like in the middle of a change, without the dust: from here it can turn to another hour at once. */
  const present = () => blend({ az: source().az, el: source().el, moon: source().moon, dim: dip() });

  function apply() {
    blend(now);
    const { az: azimuth, el: elevation, moon } = source();
    sunDirection({ azimuth, elevation }, u.sunDir.value);
    if (weather.dust > 0) thicken();
    for (const key of ['sunColor', 'zenith', 'horizon', 'glow', 'ground', 'cloud']) u[key].value.setRGB(...now[key]);
    for (const key of ['glowPower', 'stars', 'cloudAmount', 'skyIntensity']) u[key].value = now[key];
    u.disc.value = (moon ? 4 : 22) * dip();
    // the glow stands around the sun, so it has to be gone when the moon takes its place
    u.glowPower.value *= dip() ** 2 * (3 - 2 * dip());
    sun.color.setRGB(...now.sunColor);
    sun.intensity = now.sunIntensity * dip();
    scene.fog.color.setRGB(...now.fog);
    scene.fog.density = now.fogDensity;
    renderer.toneMappingExposure = now.exposure;
    scene.environmentIntensity = now.fill;
    lamps.setLevel(now.lamps);
  }

  /** Dust: every colour goes toward the dust's own, as bright as the daylight behind it allows. */
  function thicken() {
    const d = weather.dust,
      light = 0.25 + 0.75 * Math.min(1, now.sunIntensity / 6);
    const veil = 1 - (1 - d) ** 3; // a little dust already takes the blue out of the sky
    const dusty = weather.color.map((c) => c * light);
    for (const key of ['zenith', 'horizon', 'fog', 'cloud']) {
      now[key] = now[key].map((v, i) => lerp(v, dusty[i], key === 'zenith' ? veil * 0.8 : veil));
    }
    now.sunIntensity *= (1 - d) ** 2 * 0.97 + 0.03;
    now.glowPower *= 1 - 0.8 * veil;
    now.skyIntensity = lerp(now.skyIntensity, 1, veil);
    now.stars *= 1 - d;
    now.cloudAmount *= 1 - d;
    now.fogDensity = Math.exp(lerp(Math.log(now.fogDensity), Math.log(0.045), d));
  }

  function setWeather({ dust = weather.dust, wind = weather.wind, color = weather.color } = {}) {
    if (Math.abs(dust - weather.dust) > 0.0005 || color !== weather.color) stale = true;
    Object.assign(weather, { dust, wind, color });
  }

  function setTime(next, { instant = false, seconds = QUICK } = {}) {
    if (!hours[next] || next === name) return;
    from = k < 1 ? present() : read(hours[name || next]);
    to = read(hours[next]);
    name = next;
    k = instant ? 1 : 0;
    lasts = seconds;
    if (instant) from = to;
    apply();
    refreshEnvironment();
    events.emit('time', { name, label: hours[name].label, lamps: hours[name].lamps });
  }

  let envClock = 0,
    owed = false,
    moving = false,
    lasts = QUICK;
  function update(dt) {
    dome.position.copy(camera.position);
    envClock -= dt;
    if (k < 1 || stale) {
      k = Math.min(1, k + dt / lasts);
      stale = false;
      apply();
      owed = true;
    }
    if (owed && (envClock <= 0 || (k === 1 && moving))) {
      envClock = Math.max(0.5, lasts / 20);
      owed = false;
      refreshEnvironment();
    }
    moving = k < 1;
    sun.target.position.set(camera.position.x, 0, camera.position.z);
    sun.position.copy(sun.target.position).addScaledVector(u.sunDir.value, 200);
  }
  return {
    setTime,
    setWeather,
    weather,
    update,
    sun,
    uniforms: u,
    get time() {
      return name;
    },
    get values() {
      return now;
    },
  };
}

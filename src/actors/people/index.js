import * as THREE from 'three/webgpu';
import { createBehaviour } from './behaviour.js';
import { createCrowd } from './crowd.js';
import { loadLibrary, loadPortraits, loadStack } from './library.js';
import { populate } from './places.js';

/** The light in the street at this hour, reckoned as src/world/bazaar/index.js does it, so that people match the walls. */
const street = { lamps: 0, sky: new THREE.Color(), earth: new THREE.Color() },
  horizon = new THREE.Color();
function streetNow({ lamps, exposure, zenith, horizon: low, skyIntensity, sunColor, sunIntensity }, sunHeight) {
  street.lamps = lamps * Math.min(1, 1.45 / (lamps * exposure ** 2 + 0.01));
  const lit = 0.6 + 4.4 * Math.min(1, lamps);
  street.sky
    .setRGB(...zenith)
    .multiplyScalar(lit)
    .add(horizon.setRGB(...low).multiplyScalar(0.25))
    .multiplyScalar(skyIntensity);
  const back = sunIntensity * 0.05 * Math.max(0, Math.min(1, sunHeight * 2));
  street.earth.setRGB(sunColor[0], sunColor[1] * 0.8, sunColor[2] * 0.6).multiplyScalar(back);
  return street;
}

/**
 * Townspeople. The place may finish loading after us, so the crowd is
 * gathered on the first frame, when its spots and paths are known.
 */
export async function create(ctx) {
  const { detail, crowd: share } = ctx.quality;
  const [library, cloth, faces] = await Promise.all([loadLibrary(), loadStack('cloth'), loadStack('faces', { shrink: detail ? 1 : 2 })]);
  const object = new THREE.Group();
  let crowd = null,
    behaviour = null,
    people = [];
  const kept = [...(ctx.place?.people?.keepClear ?? [])];

  function gather(list) {
    people = list;
    people.forEach((p, i) => {
      p.id = i;
    });
    crowd = createCrowd({ library, cloth, faces, people, streetLight: ctx.local?.light });
    behaviour = createBehaviour({ ctx, people, crowd, clips: library.clips, staged: !!stage, kept });
    ctx.collision.add(behaviour.colliders);
    object.add(crowd.object);
    if (detail && ctx.isWebGPU) {
      loadPortraits()
        .then(crowd.addPortraits)
        .catch((error) => console.warn('[people] no portraits:', error));
    }
  }
  const stage = import.meta.env.DEV && ctx.params.people ? (await import('./stage.js')).stage(ctx.params.people, library) : null;
  if (stage) gather(stage);

  return {
    object,
    get people() {
      return people;
    },
    clips: library.clips,
    /** circles: { x, z, r } that people go round. */
    avoid: (circles) => kept.push(...circles),
    /** For people whom another module moves: those with `puppet` set. */
    play(p, clip) {
      crowd?.play(p, clip);
    },
    ...talkers(() => behaviour),
    update(dt, t) {
      if (!crowd) {
        const crew = [...populate({ local: ctx.local, place: ctx.place, share }), ...(ctx.modules.game?.people ?? [])];
        if (!crew.length) return;
        gather(crew);
      }
      behaviour.update(dt, t);
      crowd.update(dt, t, ctx.camera, streetNow(ctx.sky.values, ctx.sky.uniforms.sunDir.value.y));
    },
  };
}

/** What docs/PEOPLE.md promises to other modules. Before the first frame there is nobody to find. */
const TALKING = ['find', 'greet', 'talk', 'listen', 'release', 'headOf', 'meet'];
const talkers = (behaviour) => Object.fromEntries(TALKING.map((name) => [name, (...args) => behaviour()?.company[name](...args) ?? null]));

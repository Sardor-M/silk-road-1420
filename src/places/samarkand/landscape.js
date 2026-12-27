import * as THREE from 'three/webgpu';
import { cameraPosition, mix, positionWorld, smoothstep, uniform, vec4 } from 'three/tsl';
import { createTerrain } from '../../world/landscape/terrain.js';
import { loadGroundTextures, createGroundMaterial } from '../../world/landscape/groundMaterial.js';
import { createChannel } from '../../world/landscape/channel.js';
import { AROUND } from '../../world/landscape/around.js';
import { createMirror } from '../../world/landscape/mirror.js';
import { createHaze } from '../../world/landscape/haze.js';
import { createLand, createMudMaterial, createWalls } from '../../world/landscape/outskirts.js';
import { createMonuments } from '../../world/landscape/monuments.js';
import { createMountains } from '../../world/landscape/mountains.js';
import { createSmoke, createDrift, createPuffs, createTrail, createBirds } from '../../world/landscape/air.js';
import { createCity } from './city/index.js';
import { plantSquare } from './nature.js';
import { pave } from './paving.js';

/** The sky turns dark below the horizon. From a height that would show over the low western hills, so haze closes the gap. */
function createHorizon(haze) {
  const material = haze.apply(new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }), { amount: 1 });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(9400, 9400, 900, 64, 1, true).translate(0, -450, 0), material);
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * The great buildings show through the haze better than the town does. Their feet must not, or they would float:
 * those are as pale as the town around them, and paler still for eyes near the ground, who see them behind a hard edge.
 */
function settle(material, haze) {
  const fromBelow = smoothstep(36, 14, cameraPosition.y);
  const town = haze.fade(1, 0.94).max(smoothstep(300, 700, haze.distance).mul(fromBelow));
  const low = smoothstep(62, 34, positionWorld.y).mul(town);
  material.outputNode = vec4(mix(material.outputNode.rgb, haze.color, low), 1);
}

/** The square's ground and water, what grows and lives there, and the town around it out to the mountains. */
export async function create(ctx) {
  const object = new THREE.Group(),
    { detail } = ctx.quality;
  object.name = 'landscape';
  const { heightAt, geometry } = createTerrain();
  const tex = await loadGroundTextures(ctx.assets, detail);
  const haze = createHaze(ctx.sky);
  const light = { sky: ctx.sky.uniforms, sunStrength: uniform(1), lamps: uniform(0) };

  const mirror = createMirror(ctx.sky, AROUND);
  const ground = new THREE.Mesh(pave(geometry()), mirror(createGroundMaterial(tex, ctx.sky)));
  ground.receiveShadow = true;
  const channel = createChannel(tex, mirror),
    walls = createWalls(createMudMaterial(tex, light, haze));
  const city = createCity(tex, light, haze, { detail });
  const birds = createBirds(new THREE.Vector3(0, 33, -8)),
    puffs = createPuffs(tex, light, haze),
    trail = createTrail(tex.track, heightAt);
  const horizon = createHorizon(haze),
    monuments = createMonuments(tex, haze);
  settle(monuments[0].material, haze);
  const nature = await plantSquare(ctx, { heightAt, haze, townTrees: city.trees });

  object.add(
    ground,
    ...channel.objects,
    walls.mesh,
    city.object,
    ...nature.objects,
    createLand(tex, haze),
    ...monuments,
    horizon,
    createMountains(tex, haze),
    createSmoke(city.chimneys, tex, light, haze),
    ...createDrift(tex, light, haze),
    birds.object,
    puffs.object,
    trail.object,
  );

  ctx.events.on('step', ({ x, z, speed = 1, heading, foot = false, raised = false }) => {
    if (raised) return;
    if (!foot) trail.stamp(x, z, heading);
    puffs.kick(x, heightAt(x, z), z, foot ? speed * 0.4 : speed);
  });
  const setTime = (name) => {
    // the sun is so low at dusk that a garden wall would put the whole square in shade
    walls.mesh.castShadow = name !== 'dusk';
    birds.object.visible = name !== 'night';
  };
  ctx.events.on('time', ({ name }) => setTime(name));
  setTime(ctx.sky.time);

  function update(dt, t) {
    light.sunStrength.value = ctx.sky.values.sunIntensity;
    light.lamps.value = ctx.sky.values.lamps;
    haze.update(ctx.scene);
    horizon.position.copy(ctx.camera.position);
    puffs.update(t);
    trail.update(t);
    city.update(ctx.camera.position);
    nature.update(dt);
    if (birds.object.visible) birds.update(t);
  }

  return { object, colliders: [...channel.colliders, ...nature.colliders, ...walls.colliders], heightAt, update };
}

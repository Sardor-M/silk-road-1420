import * as THREE from 'three/webgpu';
import { loadTextures, paintedMaterial, locksMaterial, fuzzMaterial } from './materials.js';
import { buildShells } from './fuzz.js';
import { buildStrips } from './strips.js';
import { Walker } from './walker.js';
import { Passenger } from './passenger.js';
import { Reins } from './reins.js';
import { addStreetLight, setStreetLight } from './streetlight.js';
import { createCaravan } from './caravan.js';

const SHELLS = [6, 9, 12]; // layers of short wool, by quality.detail

/** The camel you ride, and the caravan resting and walking in the square. */
export async function create(ctx) {
  const [gltf, tex] = await Promise.all([ctx.assets.gltf('models/camel.glb'), loadTextures(ctx.assets)]);
  const object = new THREE.Group();
  const camel = gltf.scene,
    mesh = (n) => camel.getObjectByName(n);
  object.add(camel);

  const clothes = paintedMaterial(tex.rider);
  mesh('body').material = paintedMaterial(tex.skin);
  mesh('tack').material = paintedMaterial(tex.tack, { side: THREE.DoubleSide });
  mesh('figure').material = clothes;
  mesh('hands').material = clothes;
  mesh('locks').geometry = buildStrips(mesh('locks').geometry);
  mesh('locks').material = locksMaterial(tex.locks);
  mesh('fuzz').geometry = buildShells(mesh('fuzz').geometry, SHELLS[ctx.quality.detail]);
  mesh('fuzz').material = fuzzMaterial(tex.fuzz);
  // the sphere holds every pose, so the far shadow maps can leave the camel out
  const around = new THREE.Sphere(new THREE.Vector3(0, 1.4, 0.3), 2.5);
  camel.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = !['fuzz', 'locks', 'hands'].includes(o.name);
    o.receiveShadow = true;
    o.boundingSphere = around;
  });

  // in the saddle view the rider is unseen but still throws a shadow
  const unseen = new THREE.MeshBasicNodeMaterial({ colorWrite: false, depthWrite: false });
  const walker = new Walker(camel, { heightAt: (x, z) => ctx.heightAt(x, z), onStep: (s) => ctx.events.emit('step', s) });
  walker.onBell = (strength) => ctx.events.emit('bell', { x: camel.position.x, z: camel.position.z, strength });
  const seat = new THREE.Object3D();
  camel.add(seat);
  const passenger = new Passenger(walker, seat),
    reins = new Reins(walker.sk);
  camel.add(reins.mesh);

  function setView(view) {
    passenger.view = view;
  }
  // decided by where the camera really is, so the body never vanishes while the camera is still on its way
  const eyes = new THREE.Vector3();
  let inside = false,
    seated = true;
  function hideWhenInside() {
    const boarding = !!ctx.explore?.boarding;
    passenger.empty = !seated || boarding;
    inside = seated && (boarding || seat.getWorldPosition(eyes).distanceTo(ctx.camera.position) < 0.6);
    mesh('figure').material = inside ? unseen : clothes;
    mesh('hands').visible = seated && !inside && !ctx.explore?.away;
  }
  function setRider(on) {
    seated = on;
    mesh('figure').visible = seated && !ctx.explore?.away;
    hideWhenInside();
  }
  setView('saddle');
  ctx.events.on('view', setView);

  function setPlayer(state, dt) {
    walker.update(state, dt);
    passenger.update(dt, state.turn, ctx.camera.aspect);
    reins.update(passenger.k, state.turn, inside ? passenger.holds : null);
  }
  const { start } = ctx.layout;
  setPlayer({ position: new THREE.Vector3(start.x, 0, start.z), heading: start.heading, speed: 0, turn: 0 }, 0);

  const caravan = ctx.place.caravan ? await createCaravan(ctx, tex) : null;
  if (caravan) object.add(caravan.object);

  // the bazaar may finish loading after us, so its light is asked for on the first frame
  let lit = false;
  function update(dt) {
    if (!lit) {
      const light = ctx.local?.light,
        materials = new Set();
      object.traverse((o) => {
        if (o.material?.colorNode) materials.add(o.material);
      });
      materials.add(clothes);
      if (light) for (const m of materials) addStreetLight(m, light);
      lit = true;
    }
    hideWhenInside();
    setStreetLight(ctx.sky.values);
    caravan?.update(dt);
  }

  return {
    object,
    seat,
    setPlayer,
    update,
    colliders: caravan?.colliders,
    caravan,
    walker,
    setView,
    setRider,
    /** Where the traveller's own hands belong while the camera sits in the saddle, in the space of `body`. Otherwise null. */
    get holds() {
      return inside ? { body: camel, ...passenger.holds } : null;
    },
  };
}

import * as THREE from 'three/webgpu';
import { PARTS, LOOK_TEXELS, createBody } from './body.js';
import { dataTexture } from './library.js';
import { createMaterials, createStreet } from './material.js';
import { createPortrait } from './portrait.js';
import { createPoses } from './poses.js';

const LEVELS = 3;
// most people drawn at a level, and how far out (metres at a normal lens)
const PORTRAIT = { most: 5, reach: 4.4 },
  NEAR = { most: 10, reach: 8 },
  MIDDLE = { most: 34, reach: 24 };
const SHADOW_NEAR = { most: 10, reach: 11 },
  SHADOW_REACH = 95;

/** Which corners of the library every person wears, and how many there are: corners[level][person]. */
function wardrobe(people, parts, levels) {
  const cells = new Float32Array(people.length * PARTS * levels * 4);
  const corners = Array.from({ length: levels }, () => new Uint32Array(people.length));
  for (const p of people) {
    for (let level = 0; level < levels; level++) {
      let total = 0;
      p.parts.forEach((name, i) => {
        const { start, count } = parts[name][level];
        cells.set([start, count, 0, 0], (p.id * PARTS * levels + level * PARTS + i) * 4);
        total += count;
      });
      corners[level][p.id] = total;
    }
  }
  return { tables: dataTexture(cells, PARTS * levels, people.length), corners };
}

/** Draws every person: one mesh per level of detail, and two more seen only by the shadow maps. */
export function createCrowd({ library, cloth, faces, people, streetLight }) {
  const n = people.length,
    slots = library.slots.length;
  const poses = createPoses(library, n);
  const colours = new Float32Array(n * slots * LOOK_TEXELS * 4);
  for (const p of people) {
    library.slots.forEach((slot, s) => {
      if (p.look[slot]) colours.set(p.look[slot], (p.id * slots + s) * LOOK_TEXELS * 4);
    });
  }
  const looks = dataTexture(colours, slots * LOOK_TEXELS, n),
    street = createStreet(streetLight);
  const body = createBody({ library, pose: poses.texture, people: n });
  const { tables, corners } = wardrobe(people, library.source.parts, LEVELS);
  const { material, caster } = createMaterials({ body, library, tables, looks, cloth, faces, street });

  const object = new THREE.Group();
  /** worn: corners per person at this level. */
  function layer(level, worn, most, mat) {
    const geometry = new THREE.InstancedBufferGeometry();
    // positions come from the library's textures; the attribute only tells three.js how many corners there are
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Math.max(...worn) * 3), 3));
    const who = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2).setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < most; i++) who.array[i * 2 + 1] = level;
    geometry.setAttribute('who', who);
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    object.add(mesh);
    const it = {
      mesh,
      count: 0,
      most,
      longest: 0,
      clear() {
        it.count = it.longest = 0;
      },
      add(p) {
        who.array[it.count++ * 2] = p.id;
        it.longest = Math.max(it.longest, worn[p.id]);
      },
      // everybody in a layer costs as many corners as its largest person
      done() {
        who.needsUpdate = true;
        geometry.instanceCount = it.count;
        geometry.setDrawRange(0, it.longest);
      },
    };
    return it;
  }
  const near = layer(0, corners[0], NEAR.most, material);
  const middle = layer(1, corners[1], MIDDLE.most, material);
  const far = layer(2, corners[2], n, material);
  const screen = [near, middle, far];
  for (const s of screen) s.mesh.receiveShadow = true;
  const shadowNear = layer(1, corners[1], SHADOW_NEAR.most, caster),
    shadowFar = layer(2, corners[2], n, caster);
  for (const s of [shadowNear, shadowFar]) {
    s.mesh.castShadow = true;
    // present for the sun's orthographic cameras, absent for the rider's
    s.mesh.onBeforeRender = (_r, _s, camera) => {
      s.mesh.geometry.instanceCount = camera.isOrthographicCamera ? s.count : 0;
    };
  }

  let portrait = null;
  /** source: the bodies of the portrait level, which may arrive after the crowd is on screen. */
  function addPortraits(source) {
    const worn = wardrobe(people, source.parts, 1);
    const mat = createPortrait({ body, source, tables: worn.tables, looks, cloth, faces, street });
    portrait = layer(0, worn.corners[0], PORTRAIT.most, mat);
    portrait.mesh.receiveShadow = true;
    screen.push(portrait);
  }

  const frustum = new THREE.Frustum(),
    matrix = new THREE.Matrix4(),
    ball = new THREE.Sphere(new THREE.Vector3(), 1.25);
  const order = people.slice();

  function levelFor(p, d) {
    // somebody drawn as a portrait stays one a little further out, so that nobody flickers between two bodies
    if (portrait && portrait.count < PORTRAIT.most && d < PORTRAIT.reach * (p.portrait ? 1.15 : 1)) return portrait;
    if (d < NEAR.reach && near.count < NEAR.most) return near;
    return d < MIDDLE.reach && middle.count < MIDDLE.most ? middle : far;
  }

  function sortByDetail(camera) {
    const zoom = Math.tan((camera.fov * Math.PI) / 360) / Math.tan((58 * Math.PI) / 360);
    const { x, y, z } = camera.position;
    for (const p of people) p.distance = Math.hypot(p.x - x, p.y + 1 - y, p.z - z);
    order.sort((a, b) => a.distance - b.distance);
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const layers = [...screen, shadowNear, shadowFar];
    for (const s of layers) s.clear();
    for (const p of order) {
      if (p.hidden) continue;
      ball.center.set(p.x, p.y + 0.95, p.z);
      p.seen = frustum.intersectsSphere(ball);
      const d = p.distance * zoom;
      if (p.seen) {
        const chosen = levelFor(p, d);
        p.portrait = chosen === portrait;
        chosen.add(p);
      }
      if (p.distance < SHADOW_REACH) (d < SHADOW_NEAR.reach && shadowNear.count < SHADOW_NEAR.most ? shadowNear : shadowFar).add(p);
    }
    for (const s of layers) s.done();
  }

  let turn = 0;
  function update(dt, t, camera, now) {
    turn++;
    poses.remember();
    sortByDetail(camera);
    for (const p of people) {
      if (p.hidden) continue;
      p.owed = (p.owed ?? 0) + dt;
      // far away or behind the camera, a pose every third frame is plenty
      if (turn > 2 && !p.act && (p.distance > 45 || (!p.seen && p.distance > 14)) && (turn + p.id) % 3) continue;
      poses.advance(p, p.owed);
      p.owed = 0;
      p.travelled = 0;
      poses.write(p);
    }
    poses.commit();
    body.tick(t, dt);
    street.set(now);
  }
  return { object, update, addPortraits, play: poses.play };
}

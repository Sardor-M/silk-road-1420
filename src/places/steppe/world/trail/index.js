import * as THREE from 'three/webgpu';
import { LAYOUT } from '../../layout.js';
import { random } from '../../../../world/landscape/noise.js';
import { roadPoint } from '../plan.js';
import { Shapes } from '../shapes.js';
import { bones, skull } from './bones.js';
import { heap, trackStones } from './cairns.js';
import { BONE, STONE } from './colours.js';
import { trailMaterial } from './material.js';
import { ALTAR } from './offerings.js';

const { cairn } = LAYOUT;

/** Track stones, the great cairn and the bones of camels, in one mesh. */
export function createTrail(heightAt, front, air, earth) {
  const r = random(33),
    b = new Shapes(),
    colliders = [];
  const block = (x, z, radius) => colliders.push({ type: 'circle', x, z, r: radius });
  trackStones(b, r, heightAt, block);
  greatCairn(b, r, heightAt, block);
  bones(b, r, heightAt, roadPoint(118, -7.5), 0.5, 1, block);
  bones(b, r, heightAt, roadPoint(246, 8.5), 2.2, 0.55, block);
  moundStones(b, r, heightAt);
  const mesh = new THREE.Mesh(b.geometry(), front.swallow(trailMaterial(air, earth)));
  mesh.castShadow = mesh.receiveShadow = true;
  return { object: mesh, colliders };
}

/** A ring of boulders round the foot of the nearest burial mound, and a heap of stones on its top. */
function moundStones(b, r, heightAt) {
  const { x, z, r: wide } = LAYOUT.kurgans[3];
  heap(b, r, { x, y: heightAt(x, z), z }, { wide: 1.1, layers: 6, seed: 900 });
  for (let i = 0; i < 34; i++) {
    const turn = (i / 34) * 6.283 + r.range(-0.05, 0.05),
      out = wide * r.range(0.88, 0.94),
      size = r.range(0.3, 0.62),
      px = x + Math.cos(turn) * out,
      pz = z + Math.sin(turn) * out;
    b.tint = r.pick(STONE);
    b.place(px, heightAt(px, pz) + size * 0.2, pz, r() * 6.3);
    b.blob(0, 0, 0, size, size * 0.62, size * 0.8, { rough: 0.34, flats: true, seed: 940 + i });
  }
}

/** The cairn of the crossing, with a flat stone for gifts before it and a skull to one side. */
function greatCairn(b, r, heightAt, block) {
  const { x, z } = cairn,
    y = heightAt(x, z);
  block(x, z, 0.72);
  heap(b, r, { x, y, z }, { wide: 0.78, layers: 9, seed: 500 });
  const base = heightAt(ALTAR.x, ALTAR.z);
  b.tint = STONE[2];
  b.place(ALTAR.x, base + ALTAR.y - 0.075, ALTAR.z, 0.1);
  b.blob(0, 0, 0, 0.36, 0.104, 0.56, { rough: 0.06, flats: true, seed: 71 });
  b.place(ALTAR.x, base + 0.08, ALTAR.z, 0.7);
  b.blob(0, 0, 0, 0.27, 0.23, 0.34, { rough: 0.3, flats: true, seed: 72 });
  b.tint = BONE;
  b.place(x - 0.15, y + 0.42, z - 0.8, 2.5);
  skull(b);
}

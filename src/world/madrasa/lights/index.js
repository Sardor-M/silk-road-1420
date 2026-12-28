import * as THREE from 'three/webgpu';
import { EAST, Frame } from '../kit/builder.js';
import { candlestick, glassLamp, lampRing, lanternModel, ledgeLamp, marbleStand } from './models.js';
import { createLanterns } from './fittings.js';
import { createFlames } from './flames.js';
import { ARCH, COURT, FLOOR, PASSAGE, SQUARE_LANTERNS, STEPS, WING } from '../plan.js';

/** Paler than flames look, so that turquoise and cobalt keep their colour by lamplight. */
const WARM = 0xffc48e,
  OIL = 0xffcb98;

/** Oil and wax only pick out the tiles nearest to them. The building itself is lit by the sky. */
const LOW = 0.4;

/**
 * Places every light of the building: 6 lanterns on marble stands on the square, 8 candlesticks on the stair, rings and
 * single glass lamps in the vaults, small lamps on ledges, 4 lanterns on the courtyard's paving.
 * `b` takes what stands outside, `inner` what belongs to the courtyard.
 */
export function placeLights(b, inner, ledges, lamps, lampLevel) {
  const flames = [],
    feet = [];
  const fire = (at, size) => flames.push({ at, size });
  const light = (x, y, z, color, intensity, range, flicker = 0.05) =>
    lamps.add(new THREE.Vector3(x, y, z), { color, intensity: intensity * LOW, range, flicker });

  // The light of each lantern is held above it and a little toward the wall: it washes the tiles
  // upward and leaves a pool on the ground without burning out the marble.
  const lantern = (x, ground, y, z, strength, height) => {
    feet.push([x, y, z]);
    light(x, ground + height, z + (ground ? 0 : -1.1), WARM, strength, 40);
  };
  for (const s of [-1, 1]) for (const [x, z] of SQUARE_LANTERNS) lantern(s * x, 0, marbleStand(b, s * x, 0, z), z, 70, 3.5);

  // candlesticks: a pair on each cheek wall, a pair by the iwan's edge, a pair by the gate
  const cheek = STEPS.half + 0.75,
    top = FLOOR + 0.12;
  for (const s of [-1, 1]) {
    for (const z of [1.55, 3.65]) fire(candlestick(b, s * cheek, top, z), 0.062);
    light(s * cheek, top + 2.6, 2.7, WARM, 48, 40);
    fire(candlestick(b, s * 6.95, FLOOR, -1.5), 0.062);
    light(s * 6.6, FLOOR + 2.2, -1.5, WARM, 23, 26);
    fire(candlestick(b, s * 3.35, FLOOR, -ARCH.depth + 0.75), 0.062);
    light(s * 3.35, FLOOR + 1.9, -ARCH.depth + 1.4, WARM, 5, 9);
  }

  // rings of glass lamps in the iwan
  for (const [x, y, r, cups, high] of [
    [0, 12.9, 1.3, 12, 25.3],
    [-3.9, 14.5, 0.85, 8, 23.2],
    [3.9, 14.5, 0.85, 8, 23.2],
  ]) {
    for (const p of lampRing(b, x, y, -3.4, high, r, cups)) fire(p, 0.045);
    light(x, y - 0.3, -3.4, OIL, x ? 20 : 30, 20);
  }

  // one glass lamp in each small arch, with two little lamps on ledges beside the door
  const back = new Frame([0, 0, -ARCH.depth], EAST);
  for (const s of [-1, 1]) {
    for (const [y, apex] of [
      [FLOOR, 7.4],
      [9.45, 12.95],
    ]) {
      const x = s * 6.05,
        up = y > FLOOR;
      fire(glassLamp(b, x, up ? 11.35 : 5.0, -ARCH.depth - 0.95, apex - 0.05, up ? 1.0 : 1.25), 0.05);
      for (const e of [-1, 1]) fire(ledgeLamp(b, back, x + e * 0.98, y + 1.5, -2.4), 0.036);
      light(x, y + (up ? 1.5 : 3.0), -ARCH.depth - 1.0, OIL, 4, 6);
    }
  }
  // passage and wing doors
  const L = PASSAGE.from - PASSAGE.to;
  for (const [k, y, high] of [
    [0.09, 6.9, 10.95],
    [0.52, 5.9, 8.35],
    [0.86, 5.9, 8.35],
  ]) {
    const z = PASSAGE.from - L * k;
    fire(glassLamp(b, 0, y, z, high, 1.5), 0.07);
    light(0, y - 0.35, z, OIL, 11, 12);
  }
  for (const s of [-1, 1]) {
    fire(glassLamp(b, s * 19.45, 4.35, WING.z - 0.3, 6.4, 0.95), 0.045);
    light(s * 19.45, 3.9, WING.z + 0.3, OIL, 3.2, 6);
  }

  // courtyard
  for (const s of [-1, 1]) for (const z of [COURT.front - 7, COURT.back + 7]) lantern(s * 9.5, FLOOR, FLOOR + 0.01, z, 36, 2.8);
  for (const p of lampRing(inner, 0, 8.0, COURT.back - 2, 12.6, 0.85, 8)) fire(p, 0.045);
  light(0, 7.4, COURT.back - 1.9, OIL, 32, 15);
  for (const s of [-1, 1]) fire(glassLamp(inner, s * (COURT.halfX + 1.8), 7.4, COURT.z, 12.7, 1.5), 0.07);
  fire(glassLamp(inner, 0, 9.4, COURT.front + 1.6, 12.7, 1.3), 0.06);
  for (const { f, u, v, n } of ledges) fire(ledgeLamp(inner, f, u, v, n), 0.036);

  const meshes = new THREE.Group();
  meshes.name = 'madrasa-lights';
  meshes.add(createLanterns(lanternModel(), feet, lampLevel), createFlames(flames, lampLevel));
  return meshes;
}

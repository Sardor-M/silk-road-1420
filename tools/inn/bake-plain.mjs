/**
 * Draws the plain around the inn from above and saves public/textures/inn/plain.bin
 * (see src/places/inn/world/surfaces/plain-map.js).
 *   node tools/inn/bake-plain.mjs      Run it again after changing world/relief.js or world/camps.js. Takes a few seconds.
 */
import { writeFileSync } from 'node:fs';
import { relief } from '../../src/places/inn/world/relief.js';
import { PLAIN } from '../../src/places/inn/world/surfaces/plain-map.js';

const { size, reach, x, z, steepest } = PLAIN,
  step = reach / size,
  row = size + 2;
const land = [];
for (let j = 0; j < row; j++) {
  for (let i = 0; i < row; i++) land.push(relief(x + (i - 0.5) * step - reach / 2, z + (j - 0.5) * step - reach / 2));
}
const byte = (v) => Math.round(255 * Math.min(1, Math.max(0, v)));
const slope = (a, b) => byte(0.5 + (b.height - a.height) / (2 * step) / steepest / 2);
const data = new Uint8Array(size * size * 4);
for (let j = 0; j < size; j++) {
  for (let i = 0; i < size; i++) {
    const k = (j + 1) * row + i + 1,
      { hollow, bed, crest } = land[k];
    data.set(
      [slope(land[k - 1], land[k + 1]), slope(land[k - row], land[k + row]), byte(hollow), byte(Math.max(bed, crest * 0.5))],
      (j * size + i) * 4,
    );
  }
}
writeFileSync(new URL('../../public/textures/inn/plain.bin', import.meta.url), data);

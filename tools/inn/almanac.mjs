/** Checks the sky of the inn: when the moon was new, and where the best-known stars stand. node tools/inn/almanac.mjs */
import { BRIGHT } from '../../src/places/inn/world/sky/catalog.js';
import { STARS_TO_SCENE, apply, bearing, fromAngles } from '../../src/places/inn/world/sky/heavens.js';

/** Mean new moons corrected with the main terms (Meeus, chapter 49), as Julian-calendar dates. */
const sin = (d) => Math.sin((d * Math.PI) / 180);
for (let k = Math.floor((1420.5 - 2000) * 12.3685); k < (1420.8 - 2000) * 12.3685; k++) {
  const T = k / 1236.85,
    M = 2.5534 + 29.1053567 * k,
    m = 201.5643 + 385.81693528 * k,
    F = 160.7108 + 390.67050284 * k;
  const jd =
    2451550.09766 +
    29.530588861 * k +
    0.00015437 * T * T -
    0.4072 * sin(m) +
    0.17241 * sin(M) +
    0.01608 * sin(2 * m) +
    0.01039 * sin(2 * F) +
    0.00739 * sin(m - M) -
    0.00514 * sin(m + M);
  const c = Math.floor(jd + 0.5) + 32082,
    d = Math.floor((4 * c + 3) / 1461),
    e = c - Math.floor((1461 * d) / 4),
    n = Math.floor((5 * e + 2) / 153);
  const year = d - 4800 + Math.floor(n / 10),
    month = n + 3 - 12 * Math.floor(n / 10),
    day = e - Math.floor((153 * n + 2) / 5) + 1;
  console.log(`new moon: Julian day ${jd.toFixed(1)} = ${year}-${month}-${day} (Julian calendar)`);
}
const where = (lon, lat) => {
  const b = bearing(apply(STARS_TO_SCENE, fromAngles(lon, lat)));
  return `bearing ${b.azimuth.toFixed(0)}, ${b.height.toFixed(0)} up`;
};
const pick = (name, i) => {
  const s = BRIGHT.filter((q) => q.name === name)[i];
  return where(s.lon, s.lat);
};
for (const [label, name, i] of [
  ['Polaris', 'UMi', 0],
  ['Dubhe', 'UMa', 0],
  ['Alkaid', 'UMa', 7],
  ['Arcturus', 'Boo', 0],
  ['Vega', 'Lyr', 0],
  ['Deneb', 'Cyg', 0],
  ['Altair', 'Aql', 0],
  ['Antares', 'Sco', 0],
  ['Caph', 'Cas', 1],
  ['Fomalhaut', 'PsA', 0],
])
  console.log(label.padEnd(10), pick(name, i));
console.log('galactic centre', where(266.405, -28.936));
console.log('stars', BRIGHT.length, 'up', BRIGHT.filter((s) => apply(STARS_TO_SCENE, fromAngles(s.lon, s.lat))[1] > 0).length);

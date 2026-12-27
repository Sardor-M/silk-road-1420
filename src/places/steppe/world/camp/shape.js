import { LAYOUT } from '../../layout.js';

/** Measures of the trellis tent, in metres. The door looks along +z; angles run round from there. */
export const TENT = { radius: LAYOUT.camp.radius, wall: 1.72, crown: 0.72, top: 3.12, door: { half: 0.56, high: 1.62 } };
/** Half of the angle that the door takes out of the wall. */
export const GAP = Math.asin((TENT.door.half + 0.06) / TENT.radius);
const AROUND = Math.PI * 2 - GAP * 2;

/** A point of the round wall: share runs 0..1 from one door post round to the other. */
export function onWall(share, y, out = 0) {
  const a = GAP + share * AROUND,
    r = TENT.radius + out;
  return [Math.sin(a) * r, y, Math.cos(a) * r];
}

/** The roof from the wall (0) to the crown (1): steep over the wall, then straight, as bent poles make it. */
export function onRoof(angle, share, lift = 0) {
  const { radius, wall, crown, top } = TENT;
  const r = radius + (crown - radius) * (share * 0.86 + 0.14 * share ** 1.8),
    y = wall + (top - wall) * (1 - (1 - share) ** 1.22);
  return [Math.sin(angle) * (r + lift * 0.5), y + lift, Math.cos(angle) * (r + lift * 0.5)];
}

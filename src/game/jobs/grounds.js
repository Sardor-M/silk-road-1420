import { GROUNDS } from './crowds.js';
import { JOBS } from './index.js';

/** The ground that the traditional games of a place are played on, as circles { x, z, r }. */
export const groundsOf = (place) =>
  (JOBS[place]?.games ?? []).flatMap(({ id, at: [x, z], heading: h }) =>
    (GROUNDS[id] ?? []).map(([left, ahead, r]) => ({
      x: x + left * Math.cos(h) + ahead * Math.sin(h),
      z: z + ahead * Math.cos(h) - left * Math.sin(h),
      r,
    })),
  );

/** Whether nothing should grow at a spot, because people play there. */
export function trodden(place) {
  const grounds = groundsOf(place);
  return (x, z, room = 0) => grounds.some((g) => Math.hypot(x - g.x, z - g.z) < g.r + room);
}

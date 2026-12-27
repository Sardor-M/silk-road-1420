/** Small helpers that every behaviour shares. */
export const TAU = Math.PI * 2;
export const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
/** The shortest way round from one heading to another, -PI..PI. */
export const turnTo = (from, to) => ((((to - from + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
/** How much of the way to go in dt seconds, the same at every frame rate. */
export const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
export const headingOf = (dx, dz) => Math.atan2(dx, dz);

/** A point in a disc, evenly spread. */
export function around(random, x, z, r) {
  const a = random() * TAU,
    q = Math.sqrt(random()) * r;
  return { x: x + Math.sin(a) * q, z: z + Math.cos(a) * q };
}

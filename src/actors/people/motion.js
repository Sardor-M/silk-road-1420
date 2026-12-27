const TAU = Math.PI * 2;

export const wrap = (angle) => angle - TAU * Math.round(angle / TAU);
export const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
export const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
/** Turns a person toward a heading at no more than `rate` radians a second. */
export const turnTo = (p, heading, rate, dt) => {
  p.heading += clamp(wrap(heading - p.heading), -rate * dt, rate * dt);
};

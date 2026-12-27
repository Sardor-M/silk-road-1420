const smooth = (a, b, x) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Metres covered by two steps, as tools/people/clips.py makes them. */
const WALK = 1.46,
  RUN = 2.6;
const EASY = 1.6; // metres a second at which the steps are as long as they get

/** How much of standing, walking and running there is in somebody who moves at this speed, and how far two steps then go. */
export function gaitAt(speed) {
  const run = smooth(2.1, 3.7, speed),
    moving = Math.min(1, (speed / EASY) ** 0.6),
    walk = (1 - run) * moving;
  return { stand: 1 - run - walk, walk, run, stride: Math.max(0.2, walk * WALK + run * RUN) };
}

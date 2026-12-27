import { createTouches } from './touches.js';

const range = (a, b) => a + Math.random() * (b - a);
/** Sounds that go on, how loud they are, and how many metres they keep their full strength. */
const STEADY = {
  stream: [0.3, 2.2],
  river: [0.3, 9],
  oven: [0.36, 1.2],
  lamp: [0.14, 0.6],
  flap: [0.4, 2.2],
  leaves: [0.24, 3],
  reeds: [0.24, 3],
  flies: [0.14, 0.7],
  bees: [0.2, 0.9],
  simmer: [0.26, 0.9],
  mill: [0.34, 1.8],
};
const REACH = 18,
  MOST = 6;
const resolve = (value) => (typeof value === 'function' ? value() : value);

/** The sources a scene lists: { name, at, level?, reach?, every?, hours?, when? }. See docs/SOUND.md. */
export function createNearby(mixer, sources) {
  const { sound } = createTouches(mixer);
  const entries = sources.filter(({ name }) => name).map((source) => ({ ...source, steady: null, next: -Infinity }));

  /** Where a source is and how far away, or null if it cannot be heard. */
  function heard(entry, ear, hour) {
    if (entry.when && !entry.when()) return null;
    if (entry.hours && !entry.hours.includes(hour)) return null;
    const at = resolve(entry.at);
    if (!at) return null;
    const distance = Math.hypot(at.x - ear.x, (at.y ?? 1) - ear.y, at.z - ear.z);
    return distance < (entry.reach ?? REACH) ? { entry, at: { x: at.x, y: at.y ?? 1, z: at.z }, distance } : null;
  }

  return {
    update(t, { ear, hour, quiet }) {
      const near = entries
        .map((entry) => heard(entry, ear, hour))
        .filter(Boolean)
        .sort((a, b) => a.distance - b.distance);
      const going = near.filter(({ entry }) => STEADY[entry.name] && !entry.every).slice(0, MOST);
      for (const { entry, at, distance } of going) {
        const [level, full] = STEADY[entry.name];
        entry.steady ??= mixer.steady(entry.name, {
          at,
          near: full,
          rolloff: 1.7,
          exact: true,
          offset: Math.random() * 20,
          rate: range(0.95, 1.05),
        });
        // fades out toward the edge of its reach, so that nothing switches off
        const edge = Math.min(1, ((entry.reach ?? REACH) - distance) / 3);
        entry.steady.move(at, t);
        entry.steady.level(level * (entry.level ?? 1) * edge * quiet, t);
      }
      for (const entry of entries) {
        if (!entry.steady || going.some((g) => g.entry === entry)) continue;
        entry.steady.stop(t);
        entry.steady = null;
      }
      for (const { entry, at } of near) {
        if (!entry.every || t < entry.next) continue;
        // a source that has just come into reach does not answer at once
        const first = entry.next < t - entry.every[1] - 1;
        entry.next = t + range(...entry.every) * (first ? Math.random() : 1);
        if (!first) sound(t, entry.name, { at, level: (entry.level ?? 1) * quiet, rolloff: 1.3, echo: 0.15 });
      }
    },
  };
}

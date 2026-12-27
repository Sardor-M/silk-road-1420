const range = (a, b) => a + Math.random() * (b - a);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** What lies on the ground of a place where it says nothing else. */
const GROUNDS = { tashkent: 'earth', river: 'sand', steppe: 'gravel', inn: 'earth', pass: 'gravel', samarkand: 'earth' };
/** How loudly a sole meets each of them. */
const SOLES = { earth: 0.17, gravel: 0.15, sand: 0.12, brick: 0.15, wood: 0.19, carpet: 0.11, water: 0.15 };
const FIRM = new Set(['brick', 'wood']);

/** Steps of the camel and of your own feet, the robe that moves with them, and your breath. */
export function createWalking(mixer, place) {
  const { ground = () => null, hard = () => false, wet = () => false } = place.sound || {};
  let left = false,
    effort = 0,
    inhale = false,
    nextBreath = 0;

  function under({ x, y = 0, z, raised }) {
    const known = ground(x, z, y);
    if (known) return known;
    if (!raised && wet(x, z)) return 'water';
    return raised || hard(x, z) ? 'brick' : (GROUNDS[place.id] ?? 'earth');
  }

  function onFoot(t, step, pace) {
    const floor = under(step),
      aside = left ? 0.13 : -0.13;
    const level = (SOLES[floor] ?? SOLES.earth) * (0.75 + 0.6 * pace) * range(0.8, 1.1);
    if (floor === 'water') mixer.play('wade', t, { pan: aside, level, rate: range(1.2, 1.4) });
    else mixer.play(`step ${SOLES[floor] ? floor : 'earth'}`, t, { pan: aside, level, rate: range(0.94, 1.07) });
    mixer.play('robe', t + 0.05, { pan: -aside, level: 0.035 + 0.035 * pace, rate: range(0.9, 1.15) });
  }

  return {
    /** One foot comes down: { x, y, z, speed, foot, raised }, foot meaning yours. */
    step(t, step) {
      const { speed = 1.9, foot = false } = step;
      left = !left;
      if (foot) {
        onFoot(t, step, clamp01((speed - 0.6) / 2.6));
        return;
      }
      const floor = under(step),
        pace = clamp01((speed - 0.5) / 4.5);
      const pad = floor === 'water' ? 'wade' : FIRM.has(floor) ? 'padHard' : 'padSoft';
      mixer.play(pad, t, { pan: left ? 0.22 : -0.22, level: 0.13 + 0.12 * pace, rate: range(0.92, 1.08) });
    },
    /** Breath: nearly nothing while you stand, clearer after hurrying. Only on foot. */
    update(t, { foot, speed }) {
      effort += ((foot ? clamp01((speed - 1.2) / 1.9) : 0) - effort) * 0.02;
      if (!foot || t < nextBreath) return;
      inhale = !inhale;
      nextBreath = t + (inhale ? range(1.2, 1.4) : range(2.1, 2.9)) * (1 - 0.45 * effort);
      const level = (inhale ? 0.014 : 0.018) + 0.07 * effort;
      mixer.play(inhale ? 'breathIn' : 'breathOut', t, { level, rate: range(0.95, 1.05) + 0.1 * effort });
    },
  };
}

const FASTEST = 35,
  HIGHEST = 120; // metres a second, and metres above the ground
const JUMP = 90; // faster than this the visitor was put somewhere else
const SHARP = 1.0,
  SURGE = 11; // radians and metres a second, every second
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const UNDER_MUSIC = 0.6; // what the guided flight leaves of the wind, so that its tune is heard
const range = (a, b) => a + Math.random() * (b - a);

/** The flying carpet: air that grows with speed, thin wind that grows with height, wool that flutters. It reads all from the way. */
export function createCarpetSound(mixer) {
  const pair = (name, pan, offset) => [-pan, pan].map((side, i) => mixer.steady(name, { index: i, pan: side, offset: i * offset }));
  const air = pair('rushing', 0.75, 5),
    high = pair('highWind', 0.8, 7),
    cloth = mixer.steady('flutter', { pan: 0.1 });
  let before = null,
    speed = 0,
    course = null,
    surging = 0,
    quietUntil = 0,
    aloft = false;

  /** Sharpness of the turn and gain of speed since the last look. */
  function follow(t, { x, y, z }) {
    const old = before;
    before = { t, x, y, z };
    if (!old || t <= old.t) return { turn: 0, surge: 0 };
    const seconds = t - old.t,
      dx = x - old.x,
      dz = z - old.z,
      pace = Math.hypot(dx, y - old.y, dz) / seconds;
    if (pace > JUMP) return { turn: 0, surge: 0 };
    const was = speed,
      last = course;
    speed += (pace - speed) * Math.min(1, seconds * 5);
    course = pace > 3 ? Math.atan2(dx, dz) : null;
    const angle = course === null || last === null ? 0 : course - last;
    return { turn: Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) / seconds, surge: (speed - was) / seconds };
  }

  function land(t) {
    aloft = false;
    before = course = null;
    speed = 0;
    [...air, ...high, cloth].forEach((sound) => sound.level(0, t, 0.6));
    mixer.play('cloth', t, { level: 0.2, rate: 0.7 });
  }

  return {
    /** state: { x, y, z, height, flying, touring }; `quiet` is less than 1 behind a menu. */
    update(t, state, quiet) {
      if (!state.flying) {
        if (aloft) land(t);
        return;
      }
      if (!aloft) mixer.play('cloth', t, { level: 0.24, rate: 0.75 });
      aloft = true;
      const wind = quiet * (state.touring ? UNDER_MUSIC : 1);
      const { turn, surge } = follow(t, state),
        fast = clamp01(speed / FASTEST),
        up = clamp01(state.height / HIGHEST);
      air.forEach((side) => {
        side.level((0.02 + 0.34 * fast ** 1.5) * wind, t, 0.35);
        side.pace(0.82 + 0.5 * fast, t);
      });
      high.forEach((side) => side.level((0.02 + 0.1 * up) * wind, t, 0.8));
      cloth.level((0.05 + 0.16 * fast) * wind, t, 0.3);
      cloth.pace(0.75 + 0.55 * fast, t);

      surging = surge > SURGE ? surging + 1 : 0;
      if (t < quietUntil || quiet < 1) return;
      if (turn > SHARP && speed > 9) {
        mixer.play('snap', t, { level: 0.1 + 0.14 * fast, rate: range(0.92, 1.08), pan: range(-0.3, 0.3) });
        quietUntil = t + range(1.6, 3);
      } else if (surging >= 3) {
        mixer.play('rush', t, { level: 0.2, rate: range(0.9, 1) });
        quietUntil = t + 2.5;
      }
    },
  };
}

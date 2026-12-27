import * as THREE from 'three/webgpu';

const WALK = 1.9,
  HURRY = 5.2,
  GALLOP = 8.4,
  BACK = -0.7;
const BREATH = { out: 16, back: 9, least: 0.12 }; // seconds of galloping, seconds to recover, and the share it needs to begin again
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

/**
 * Moves the camel. It only ever goes where the rider points it: nothing here
 * steers around obstacles, it just slides along walls.
 */
export function createRider({ input, collision, heightAt, start }) {
  const pos = new THREE.Vector3(start.x, 0, start.z);
  const st = {
    position: pos,
    heading: start.heading,
    speed: 0,
    turn: 0,
    blocked: false,
    distance: 0,
    breath: 1,
    stamina: 1,
    gallops: false,
  };
  let lift = heightAt(pos.x, pos.z);

  /** A camel gallops as long as it has breath, and then trots until it has some again. */
  function breathe(dt, wants) {
    st.gallops = wants && st.breath > (st.gallops ? 0 : BREATH.least);
    st.breath = Math.max(0, Math.min(1, st.breath + (st.gallops ? -dt / (BREATH.out * st.stamina) : dt / BREATH.back)));
  }

  function update(dt, drive = input.state) {
    breathe(dt, !!drive.gallop && drive.hurry && drive.throttle > 0);
    const target =
      drive.throttle > 0
        ? (st.gallops ? GALLOP : drive.hurry ? HURRY : WALK) * drive.throttle
        : drive.throttle < 0
          ? st.speed > 0.2
            ? 0
            : BACK
          : 0;
    const rate = target > st.speed ? 1.5 : drive.throttle < 0 ? 4.0 : 2.0;
    st.speed = damp(st.speed, target, rate, dt);
    if (Math.abs(st.speed) < 0.02 && !target) st.speed = 0;

    // turns tightly at a walk, wider at a run, and can turn on the spot
    const grip = 1.45 - 0.62 * Math.min(1, Math.abs(st.speed) / HURRY);
    st.turn = damp(st.turn, drive.steer * grip, 6.5, dt);
    st.heading += st.turn * dt;

    const ox = pos.x,
      oz = pos.z;
    pos.x += Math.sin(st.heading) * st.speed * dt;
    pos.z += Math.cos(st.heading) * st.speed * dt;
    st.blocked = collision.resolve(pos);
    const moved = Math.hypot(pos.x - ox, pos.z - oz);
    st.distance += moved;
    if (st.blocked && dt > 0) st.speed = Math.sign(st.speed) * Math.min(Math.abs(st.speed), moved / dt + 0.35);
    lift = damp(lift, heightAt(pos.x, pos.z), 9, dt);
    pos.y = lift;
  }
  function reset() {
    pos.set(start.x, 0, start.z);
    st.heading = start.heading;
    st.speed = st.turn = 0;
    lift = heightAt(pos.x, pos.z);
  }
  return { state: st, update, reset };
}

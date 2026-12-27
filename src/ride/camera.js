import * as THREE from 'three/webgpu';

export const ZOOM = 14; // degrees the picture closes in while you aim
const SHOULDER = { side: 1.05, up: 0.55, closer: 0.36 };
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

/** Two views: from the saddle, over the camel's neck, and from behind. */
export function createCameraRig({ camera, input, collision, heightAt, baseFov }) {
  let view = 'saddle',
    blend = 0,
    heading = null,
    dist = 7;
  const eye = new THREE.Vector3(),
    look = new THREE.Vector3(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    probe = new THREE.Vector3();
  const smoothEye = new THREE.Vector3();
  let first = true;

  function update(dt, rider, seat) {
    const { position, speed } = rider;
    heading =
      heading === null
        ? rider.heading
        : heading + Math.atan2(Math.sin(rider.heading - heading), Math.cos(rider.heading - heading)) * (1 - Math.exp(-dt * 5));
    blend = damp(blend, view === 'saddle' ? 0 : 1, 5, dt);
    const { lookX, lookY, aim = 0 } = input.state;

    // saddle: follow the seat, but soften its bounce so nobody gets seasick
    if (seat) seat.getWorldPosition(eye);
    else eye.set(position.x, position.y + 2.75, position.z);
    if (first) {
      smoothEye.copy(eye);
      first = false;
    }
    smoothEye.x = eye.x;
    smoothEye.z = eye.z;
    smoothEye.y = damp(smoothEye.y, eye.y, 7, dt);
    const yaw = rider.heading + lookX,
      pitch = lookY + 0.02;
    a.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(10)
      .add(smoothEye);

    // behind
    const orbit = heading + lookX + Math.PI,
      up = 0.17 - lookY * 0.8;
    // over the shoulder while the bow is drawn
    const aside = aim * SHOULDER.side;
    b.set(position.x + Math.cos(orbit) * aside, position.y + 2.5 + aim * SHOULDER.up, position.z - Math.sin(orbit) * aside);
    let want = (6.2 + speed * 0.1) * (1 - aim * SHOULDER.closer);
    for (let d = 1.5; d <= want; d += 0.5) {
      // stop before walls
      probe.set(b.x + Math.sin(orbit) * Math.cos(up) * d, 0, b.z + Math.cos(orbit) * Math.cos(up) * d);
      if (collision.resolve(probe, 0.25)) {
        want = Math.max(2.2, d - 0.5);
        break;
      }
    }
    dist = damp(dist, want, want < dist ? 12 : 2.5, dt);
    probe.set(b.x + Math.sin(orbit) * Math.cos(up) * dist, b.y + Math.sin(up) * dist, b.z + Math.cos(orbit) * Math.cos(up) * dist);
    probe.y = Math.max(probe.y, heightAt(probe.x, probe.z) + 0.45);

    const e = blend * blend * (3 - 2 * blend);
    camera.position.lerpVectors(smoothEye, probe, e);
    look.lerpVectors(a, b, e);
    camera.lookAt(look);
    const fov = baseFov + Math.min(9, Math.max(0, speed - 1.9) * 2.6) - aim * ZOOM;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = damp(camera.fov, fov, 3, dt);
      camera.updateProjectionMatrix();
    }
  }
  return {
    update,
    toggle() {
      view = view === 'saddle' ? 'behind' : 'saddle';
      return view;
    },
    set(v) {
      view = v;
      blend = v === 'saddle' ? 0 : 1;
    },
    get view() {
      return view;
    },
  };
}

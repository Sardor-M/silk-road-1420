import * as THREE from 'three/webgpu';

/**
 * Every flame in the scene registers here. With WebGPU all of them are real lights;
 * on the WebGL fallback only the nearest few are, and the rest just glow.
 */
export function createLamps(scene, { isWebGPU }) {
  const lamps = [];
  const pool = [];
  const MAX = isWebGPU ? 160 : 8;
  let level = 1;

  function add(position, { color = 0xff8a3c, intensity = 18, range = 11, flicker = 0.18 } = {}) {
    const lamp = { position: position.clone(), color: new THREE.Color(color), intensity, range, flicker, seed: Math.random() * 100 };
    lamps.push(lamp);
    if (pool.length < MAX) {
      const light = new THREE.PointLight(0xffffff, 0, 10, 2);
      pool.push(light);
      scene.add(light);
    }
    return lamp; // move lamp.position to move the light
  }

  let clock = 0;
  let order = [];
  function update(dt, t, camera) {
    clock -= dt;
    if (clock <= 0 || order.length !== lamps.length) {
      clock = 0.4;
      order = lamps.slice();
      if (lamps.length > pool.length) {
        const p = camera.position;
        order.sort((a, b) => a.position.distanceToSquared(p) - b.position.distanceToSquared(p));
      }
    }
    for (let i = 0; i < pool.length; i++) {
      const lamp = order[i];
      if (!lamp) {
        pool[i].intensity = 0;
        continue;
      }
      const wave = (speed, offset) => Math.sin(t * speed + lamp.seed * offset);
      const f = 1 + lamp.flicker * (wave(11, 1) * 0.5 + wave(23.7, 3) * 0.3 + wave(5.1, 7) * 0.4);
      pool[i].position.copy(lamp.position);
      pool[i].color.copy(lamp.color);
      pool[i].distance = lamp.range;
      pool[i].intensity = lamp.intensity * f * level;
    }
  }
  return {
    add,
    update,
    setLevel: (v) => {
      level = v;
    },
    get level() {
      return level;
    },
    get count() {
      return lamps.length;
    },
  };
}

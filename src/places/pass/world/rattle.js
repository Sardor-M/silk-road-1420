import * as THREE from 'three/webgpu';
import { random } from '../../../world/landscape/noise.js';
import { LOOSE } from '../sites.js';

const COUNT = 16,
  GRAVITY = 9.8,
  NEAR = 26,
  REST = [55, 100];

/** Now and then a few stones come loose high on the cliff, bounce off the ledges, and lie still. No button starts it. */
export function createRattle(ctx, heightAt, dust) {
  const { events } = ctx,
    r = random(41),
    stones = [];
  const material = new THREE.MeshStandardNodeMaterial({ color: 0xa8957c, roughness: 0.95, flatShading: true });
  const mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), material, COUNT),
    hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const matrix = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    scale = new THREE.Vector3();
  for (let i = 0; i < COUNT; i++) mesh.setMatrixAt(i, hidden);
  mesh.name = 'falling stones';
  mesh.userData.moves = true;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  let wait = 4,
    first = true,
    clock = 0;

  function begin() {
    stones.length = 0;
    for (let i = 0; i < COUNT; i++) {
      stones.push({
        delay: 0.12 * i * r.range(0.5, 1.5),
        size: r.range(0.03, 0.09) * (i === 3 ? 1.7 : 1),
        spin: r.range(4, 12),
        bounces: 0,
        still: false,
        at: new THREE.Vector3(LOOSE.x + r.range(-0.8, 0.8), LOOSE.top + r.range(-0.6, 0.6), LOOSE.z + r.range(-0.6, 0.6)),
        speed: new THREE.Vector3(r.range(-0.9, -0.2), 0, r.range(0.1, 0.8)),
        axis: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
      });
    }
    events.emit('sound at', { name: 'hoof', at: new THREE.Vector3(LOOSE.x, LOOSE.top, LOOSE.z), level: 0.7 });
  }
  function fall(stone, dt) {
    const { at, speed, size } = stone;
    speed.y -= GRAVITY * dt;
    at.addScaledVector(speed, dt);
    const ground = heightAt(at.x, at.z) + size * 0.6;
    if (at.y > ground) return;
    at.y = ground;
    if (stone.bounces++ < 2) {
      if (size > 0.06) events.emit('sound at', { name: 'hoof', at: at.clone(), level: 0.5, rate: r.range(0.9, 1.4) });
      if (stone.bounces === 1) dust.kick(at.x, ground, at.z, 1.2);
    }
    speed.set(speed.x * 0.55, Math.abs(speed.y) * 0.28, speed.z * 0.55);
    stone.spin *= 0.6;
    stone.still = stone.bounces > 5;
  }
  return {
    object: mesh,
    update(dt) {
      const { x, z } = ctx.player?.position ?? ctx.camera.position,
        near = Math.hypot(x - LOOSE.x, z - LOOSE.z) < NEAR;
      if (near) wait -= dt;
      if (near && wait < 0) {
        begin();
        wait = first ? REST[0] : r.range(...REST);
        first = false;
      }
      if (!stones.some((s) => !s.still)) return;
      clock += dt;
      stones.forEach((s, i) => {
        s.delay -= dt;
        if (s.delay > 0 || s.still) return;
        fall(s, Math.min(dt, 0.05));
        turn.setFromAxisAngle(s.axis, clock * s.spin);
        mesh.setMatrixAt(i, matrix.compose(s.at, turn, scale.set(s.size, s.size * 0.7, s.size)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

import * as THREE from 'three/webgpu';
import { LAYOUT } from '../layout.js';

/** Metres between two frames that nobody rides, walks or flies: a reset or a shared link. */
const JUMP = 9;

/** Who is looking, on the camel, on foot or on the carpet: where they are and how they move. */
export function createVisitor(ctx) {
  let known = false;
  const visitor = {
    position: new THREE.Vector3(LAYOUT.start.x, 0, LAYOUT.start.z),
    velocity: new THREE.Vector2(), // over the ground, x and z, metres a second
    flying: false,
    jumped: true,
    update(dt) {
      const { position, velocity } = visitor,
        { x, z } = position,
        state = ctx.carpet?.state;
      visitor.flying = state === 'flying' || state === 'touring';
      position.copy(visitor.flying ? ctx.camera.position : (ctx.player?.position ?? LAYOUT.start));
      const dx = position.x - x,
        dz = position.z - z;
      visitor.jumped = !known || Math.hypot(dx, dz) > JUMP;
      known = true;
      if (visitor.jumped || dt <= 0) return;
      const k = Math.min(1, dt * 4);
      velocity.x += (dx / dt - velocity.x) * k;
      velocity.y += (dz / dt - velocity.y) * k;
    },
  };
  return visitor;
}

import * as THREE from 'three/webgpu';
import { ROPE, ropeAt } from '../../world/bazaar/plan.js';

const PACE = 0.5,
  REST = 5,
  LONG = ROPE.to - ROPE.from;
/** From how near the drums play, and from how near the crowd takes notice of a crossing. */
const HEARD = 32,
  NEAR = 20;
const BEAT = 0.23;
const ROUND = ['drumLow', null, 'drumRim', 'drumRim', 'drumLow', 'drumRim', 'drumBrush', 'drumRim'];

/** The rope dancer goes to and fro over the square with a long pole, and the drum goes with the steps. */
export function create(ctx) {
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.021, 0.021, 5.6, 8).rotateX(Math.PI / 2),
    new THREE.MeshStandardNodeMaterial({ color: 0x8a6238, roughness: 0.8 }),
  );
  pole.castShadow = true;
  pole.visible = false;
  pole.userData.moves = true;
  const drum = new THREE.Vector3((ROPE.from + ROPE.to) / 2 - 0.8, 0.35, ROPE.z - 2);
  let share = 0,
    way = 1,
    rest = 2,
    beat = 0,
    clock = 0,
    cheer = 0;

  /** Slower in the middle, where the rope swings, with a stop that makes the drummer wait. */
  function advance(dt, t) {
    if (rest > 0) {
      rest -= dt;
      return 0;
    }
    const middle = Math.exp(-(((share - 0.5) / 0.09) ** 2)),
      pace = PACE * (1 - 0.86 * middle) * (0.85 + 0.15 * Math.sin(t * 2.6));
    share += (way * pace * dt) / LONG;
    if (share > 0 && share < 1) return pace * dt;
    share = Math.min(1, Math.max(0, share));
    way = -way;
    rest = REST;
    cheer = 3.5;
    return 0;
  }

  function play(dt, away) {
    clock -= dt;
    if (away > HEARD || clock > 0) return;
    clock += BEAT;
    if (clock < 0) clock = BEAT;
    const name = rest > 0 ? 'drumRim' : ROUND[beat % ROUND.length],
      soft = rest > 0 ? 0.35 : 1;
    beat++;
    if (name) ctx.events.emit('sound at', { name, at: drum, level: 1.3 * soft * (beat % 8 === 1 ? 1 : 0.7) });
  }

  /** Those below laugh and wave when the crossing is done. */
  function applaud(dt, people, away) {
    if (cheer <= 0) return;
    const over = (cheer -= dt) <= 0;
    if (away > NEAR && !over) return;
    for (const p of people) {
      if (p.walks || p.spot || p.props.length || Math.abs(p.home.x - drum.x) > 6 || p.home.z < ROPE.z + 2 || p.home.z > ROPE.z + 7) {
        continue;
      }
      p.idle = over ? p.clipFirst : p.seed > 0.5 ? 'laugh' : 'wave';
    }
  }

  return {
    object: pole,
    update(dt, t) {
      const crowd = ctx.modules.people,
        dancer = crowd?.find('ropeDancer');
      if (!dancer) return;
      const step = advance(dt, t),
        { x, y } = ropeAt(share),
        wobble = Math.sin(t * 1.7) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4;
      const heading = (way * Math.PI) / 2,
        turned = rest > 0 ? Math.min(1, Math.max(0, (REST - rest) / 2.2)) : 1;
      const facing = heading + (1 - turned) * Math.PI;
      dancer.x = x;
      dancer.z = ROPE.z;
      dancer.lift = y - ctx.heightAt(x, ROPE.z);
      dancer.heading = facing;
      dancer.travelled += step;
      Object.assign(dancer.home, { x, z: ROPE.z, heading: facing });

      pole.visible = true;
      pole.position.set(x + Math.sin(facing) * 0.34, y + 1.06, ROPE.z + Math.cos(facing) * 0.34);
      pole.rotation.set(0.09 * wobble, facing + Math.PI / 2, 0, 'YXZ');

      const { position } = ctx.player,
        away = Math.hypot(position.x - drum.x, position.z - drum.z);
      play(dt, away);
      applaud(dt, crowd.people, away);
    },
  };
}

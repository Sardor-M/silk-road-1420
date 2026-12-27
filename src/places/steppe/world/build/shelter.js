import { float, max, mix, positionWorld, smoothstep, step, vec2, vec3, vec4 } from 'three/tsl';
import { LAYOUT } from '../../layout.js';
import { smoothstep as eased } from '../../../../world/landscape/noise.js';

const { camp, cistern } = LAYOUT;
/** Felt and earth throw warm light back into the room. */
const WARM = vec3(0.7, 0.48, 0.3);

/**
 * How closed in a point is, in the form the shared materials expect: red is the share of the sky, green the lamp
 * light between walls, blue the share of direct lamp light. Only the tent and the well have a roof here.
 */
export function createShelter() {
  const at = (p = positionWorld) => {
    const tent = p.xz.sub(vec2(camp.x, camp.z)).length();
    const inTent = smoothstep(camp.radius + 0.1, camp.radius - 0.25, tent).mul(smoothstep(3.7, 2.9, p.y));
    // daylight falls through the crown and the door
    const door = smoothstep(camp.x - 0.8, camp.x - camp.radius, p.x).mul(smoothstep(1.4, 0.3, p.z.sub(camp.z).abs()));
    const crown = smoothstep(2.2, 0.2, tent).mul(0.18);
    const well = p.xz.sub(vec2(cistern.x, cistern.z)).length();
    const inWell = smoothstep(cistern.radius + 0.4, cistern.radius - 0.1, well).mul(smoothstep(7, 6, p.y));
    // the vaulted passage down to the water is dark too, less so toward its mouth
    const out = float(cistern.x).sub(p.x),
      aside = p.z.sub(cistern.z).abs();
    const passage = smoothstep(10.6, 6.6, out)
      .mul(smoothstep(1.4, 1.3, aside))
      .mul(smoothstep(2.4, 1.8, p.y))
      .mul(step(cistern.radius, out));
    const tentShare = door.mul(0.3).add(crown).add(0.2),
      wellShare = mix(0.07, 0.17, smoothstep(-4, 4, p.y));
    const open = mix(mix(mix(1, tentShare, inTent), wellShare, inWell), 0.12, passage);
    return vec4(open, max(inTent, inWell).mul(0.05), 1, 1);
  };
  const bounce = (value) => WARM.mul(value.g);
  const bounceOn = (normal, point = positionWorld) => bounce(at(point)).mul(normal.y.mul(0.25).add(1));
  return { at, bounce, bounceOn };
}

/** 0..1: how far a point is out of the wind, in the tent or down in the well. */
export function shelteredAt({ x, y, z }) {
  const tent = Math.hypot(x - camp.x, z - camp.z),
    well = Math.hypot(x - cistern.x, z - cistern.z),
    { from, to, width } = cistern.steps,
    onStairs = Math.abs(z - cistern.z) < width / 2 && x < cistern.x && x > cistern.x - to;
  const inWell = Math.max(1 - eased(cistern.radius, cistern.radius + 1, well), onStairs ? 1 - eased(from + 3, to - 1, cistern.x - x) : 0);
  return Math.max(y < 3.7 ? 1 - eased(camp.radius - 0.5, camp.radius + 0.4, tent) : 0, y < 4 ? inWell : 0);
}

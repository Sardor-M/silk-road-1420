import { vec3, vec4, positionWorld, smoothstep, mix, max } from 'three/tsl';
import { MARKET, GATE } from '../layout.js';

const WARM = vec3(0.72, 0.47, 0.27);
/** Between the inner and the outer face of the wall behind the shops, from the middle of the street, and above the shops. */
const BACK = 7.55,
  SHOP_ROOF = 3.6;

/**
 * How closed in a point is, in the form the bazaar's materials, the people and the camels expect:
 * red is the share of the sky, green the lamp light between the walls, blue the share of direct lamp light.
 * The market is one long covered box, so this is worked out instead of baked.
 */
export function createLight() {
  const { x0, x1, roof, wall, yard } = MARKET;
  const at = (p = positionWorld) => {
    const along = smoothstep(x0 - 2, x0 + 8, p.x).mul(smoothstep(x1 + 1, x1 - 7, p.x));
    const inYard = smoothstep(yard.x0 - 0.65, yard.x0 - 0.3, p.x)
      .mul(smoothstep(yard.x1 + 0.65, yard.x1 + 0.3, p.x))
      .mul(smoothstep(0, -5, p.z));
    const west = p.z.negate();
    const depth = max(p.z, mix(west, west.sub(8), inYard)); // the yard moves the west wall back
    const room = smoothstep(BACK + 0.5, BACK, max(p.z, west.sub(inYard.mul(-yard.z - BACK))));
    const ceiling = mix(roof, SHOP_ROOF, smoothstep(wall + 0.1, wall + 0.6, depth));
    const under = smoothstep(ceiling.add(0.2), ceiling.sub(0.3), p.y);
    const inMarket = along.mul(under).mul(room);
    const inner = mix(0.17, 0.075, smoothstep(4.0, 6.4, depth)).mul(smoothstep(-0.5, 2.4, p.y).mul(0.3).add(0.7));
    const passage = smoothstep(GATE.x + 1, GATE.x - 2.5, p.x)
      .mul(smoothstep(GATE.x - GATE.deep - 1, GATE.x - GATE.deep + 2.5, p.x))
      .mul(smoothstep(GATE.wide / 2 + 1, GATE.wide / 2 + 0.2, p.z.sub(GATE.z).abs()))
      .mul(smoothstep(6.4, 5.8, p.y));
    const closed = max(inMarket, passage);
    return vec4(mix(mix(1, inner, inMarket), 0.3, passage), closed.mul(0.34), 1, 1);
  };
  const bounce = (value) => WARM.mul(value.g).mul(2);
  const bounceOn = (normal, point = positionWorld) => bounce(at(point)).mul(normal.y.mul(0.25).add(1));
  return { at, bounce, bounceOn };
}

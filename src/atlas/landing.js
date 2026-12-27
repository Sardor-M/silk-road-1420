import { params } from '../core/params.js';
import { ARRIVALS } from './arrivals.js';

/** Where the visitor hangs in the air above a place when the clouds open. */
function above({ THREE, place }) {
  const [from, toward] = ARRIVALS[place.id].path[0];
  return { from: new THREE.Vector3(...from), toward: new THREE.Vector3(...toward) };
}
/** Whether the visitor comes on the carpet and not on a camel. */
export const byCarpet = (ctx) => !!ctx.carpet && (params.tour || params.by === 'carpet');

/**
 * Hands the eye above the place to the carpet: visitors steer it themselves, or the tour does. Returns false if the carpet
 * does not take them; then they come down to the camel.
 */
export function takeCarpet(ctx, tour) {
  try {
    ctx.arrival.end();
    if (tour) tour.fly(ctx);
    else ctx.carpet.board(above(ctx));
    if (ctx.carpet.state !== 'none') return true;
  } catch (error) {
    console.warn('[carpet] does not fly here:', error);
    ctx.carpet.putAway();
  }
  tour?.remove();
  return false;
}

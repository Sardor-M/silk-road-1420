const NOTICED = 6.5; // metres from which a thing shows its little star
const STARS = 4;
const SIDEWAYS = 0.42; // radians off the middle of the view at which a thing can still be chosen

/** Every thing that can be touched, and the one you are looking at. */
export function createThings(ctx) {
  const { Vector3 } = ctx.THREE;
  const list = new Set(),
    ahead = new Vector3(),
    way = new Vector3();
  const resolve = (value) => (typeof value === 'function' ? value() : value);

  function add(thing) {
    const entry = { ...thing, reach: thing.reach ?? 2.2, place: ctx.place.id, point: new Vector3() };
    list.add(entry);
    return () => list.delete(entry);
  }

  /** from: the head of somebody seen from behind. near: what shows a star. focus: what E would touch. */
  function look(from = null) {
    const { camera } = ctx,
      near = [],
      eye = from ?? camera.position;
    let focus = null,
      best = SIDEWAYS;
    camera.getWorldDirection(ahead);
    for (const thing of list) {
      if (thing.when && !thing.when()) continue;
      const at = resolve(thing.at);
      if (!at) continue;
      way.copy(thing.point.copy(at)).sub(eye);
      const distance = way.length();
      if (distance > Math.max(NOTICED, thing.reach)) continue;
      // from behind, what stands beside the walker counts as in front
      const angle = way.angleTo(ahead) * (from ? 0.55 : 1);
      if (angle < 1.2) near.push({ thing, distance });
      // something right in front of you needs less exact aiming
      const off = angle * Math.min(1, 0.45 + distance / 4);
      if (distance < thing.reach + 0.55 && off < best) {
        best = off;
        focus = thing;
      }
    }
    near.sort((a, b) => a.distance - b.distance).splice(STARS);
    return { near: near.map((n) => n.thing), focus };
  }
  return { add, look, resolve, list };
}

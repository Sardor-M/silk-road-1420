import { flatBread } from '../../../explore/props.js';
import { COURT } from '../layout.js';

/** Across the yard between fires, rugs and camels, to a corner behind the lantern. */
const FLIGHT = [
  [10.4, -198.4],
  [4.8, -201.6],
  [1.2, -206.4],
  [2.2, -212.6],
  [-0.6, -219.6],
  [4.4, -222.6],
  [9.4, -221.4],
].map(([x, z]) => ({ x, z }));
const GALLOP = { walk: 3.0, stride: 1.25, shy: 0 };
const LEAD = 1.3; // seconds before the boy notices

function pathOf(points) {
  let s = 0;
  const measured = points.map((p, i) => {
    if (i) s += Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z);
    return { ...p, s };
  });
  return { points: measured, length: s };
}

/** The cook's goat breaks loose with a loaf when a visitor comes into the court, and a boy runs after it. */
export function createThief(ctx, goat) {
  const loaf = flatBread(0.09),
    { animal } = goat,
    start = { x: animal.x, z: animal.z };
  let leg = -1,
    since = 0,
    boy = null;
  loaf.rotation.set(0.5, 0, 0.4);
  loaf.visible = false;

  const visitorInside = ({ x, z }) => Math.abs(x) < COURT.north && z < COURT.east - 1 && z > COURT.west;

  function bolt() {
    leg = 0;
    loaf.visible = true;
    goat.kind = { ...goat.kind, ...GALLOP };
    goat.headFor(FLIGHT[0], animal);
    ctx.events.emit('sound at', { name: 'bleat', at: { x: animal.x, y: 0.7, z: animal.z }, level: 1 });
  }

  function chase() {
    boy = ctx.modules.people?.find?.('inn-boy');
    if (!boy) return;
    const path = pathOf([{ x: boy.x, z: boy.z }, start, ...FLIGHT.slice(0, -1), { x: 7.9, z: -221.6 }]);
    Object.assign(boy, { walks: true, path, s: 0, way: 1, pace: 2.7, aside: 0, resting: boy.clipFirst, clipFirst: 'run' });
  }

  function giveUp() {
    const { x, z } = boy;
    Object.assign(boy, { walks: false, clipFirst: 'laugh', home: { x, z, heading: Math.atan2(animal.x - x, animal.z - z) } });
    boy = null;
  }

  return {
    object: loaf,
    get running() {
      return leg >= 0 && leg < FLIGHT.length;
    },
    update(dt) {
      if (leg < 0 && visitorInside(ctx.player.position)) bolt();
      if (leg < 0) return;
      const before = since;
      since += dt;
      if (before < LEAD && since >= LEAD) chase();
      if (leg < FLIGHT.length) {
        goat.doing = 'walk';
        goat.wait = 9;
        const goal = FLIGHT[leg];
        if (Math.hypot(goal.x - animal.x, goal.z - animal.z) < 0.7 && ++leg < FLIGHT.length) goat.headFor(FLIGHT[leg], animal);
        if (leg === FLIGHT.length) Object.assign(goat, { doing: 'stand', wait: 1e6 });
      }
      if (boy && boy.s > boy.path.length - 1) giveUp();
      const ahead = 0.52 * animal.scale;
      loaf.position.set(
        animal.x + Math.sin(animal.heading) * ahead,
        animal.y + 0.66 * animal.scale,
        animal.z + Math.cos(animal.heading) * ahead,
      );
    },
  };
}

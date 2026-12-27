import { wrapAngle } from '../actors/camel/math.js';

const CLEAR_OF_PEOPLE = 1.7;
const OVER_FLOOR = 1.15; // metres above the ground at which the map of solid things can be asked
const LYING = 0.03; // metres the carpet's middle lies over the ground
const STEP_OFF = 1.5; // metres in front of the carpet's middle where you stand up
const FROM_EXIT = 6; // metres around the exit where stepping off would end the visit
const RINGS = [0, 2.5, 4.5, 7, 10, 14, 19, 25, 32, 40];
const WAY_OUT = 14; // metres that must be open to one side, or the carpet would sit in a room like a bird
const CLIMBS = [18, 36]; // metres the carpet may rise first to get over what stands in the way
const BRUSHES = [4, 10, 40]; // steps out of forty
const TAKES_YOU_TO = 13; // metres: things nearer than this draw the landing to them

/** Finds places where the carpet can lie and you can stand, and ways through the air to get there. */
export function createSpots(ctx, space) {
  const { Vector3 } = ctx.THREE;
  const { exit } = ctx.layout,
    leaves = (x, z) => !!exit && Math.hypot(x - exit.x, z - exit.z) < exit.r + FROM_EXIT;
  const wet = ctx.place.sound?.wet ?? (() => false),
    bounds = ctx.place.foot?.playable;
  const standable = (x, z) => !leaves(x, z) && !wet(x, z) && !ctx.collision.resolveOnFoot({ x, z }, 0.32, { bounds });

  function crowded(x, z) {
    const near = (q) => Math.hypot(q.x - x, q.z - z) < CLEAR_OF_PEOPLE,
      camel = ctx.rider.state.position;
    return Math.hypot(camel.x - x, camel.z - z) < 3 || (ctx.modules.people?.people ?? []).some(near);
  }

  /** The ground under the carpet must be flat enough and open to the sky, or at least to where the carpet comes from. */
  function lies(x, z, heading, from, climbs = [], brush = 0) {
    const sin = Math.sin(heading),
      cos = Math.cos(heading),
      y = ctx.heightAt(x, z);
    const corners = [
      [0.9, 0.5],
      [0.9, -0.5],
      [-0.9, 0.5],
      [-0.9, -0.5],
    ].map(([a, b]) => [x + sin * a + cos * b, z + cos * a - sin * b]);
    const flat = corners.every(([cx, cz]) => Math.abs(ctx.heightAt(cx, cz) - y) < 0.28);
    const ahead = [x + sin * STEP_OFF, z + cos * STEP_OFF];
    if (!flat || ![[x, z], ahead, ...corners].every(([cx, cz]) => standable(cx, cz)) || crowded(x, z) || crowded(...ahead)) return null;
    const at = new Vector3(x, y + LYING, z);
    for (const [high, climb] of [[false, 0], [true, 0], ...climbs.map((metres) => [true, metres])]) {
      const found = wayDown(from, at, high, climb, brush);
      if (found) return found;
    }
    return null;
  }

  /** The way as a function of 0..1. high: first over the place, then down. climb: metres it rises between. Null when something is in between. brush: how many of its forty steps may touch something. */
  function wayDown(from, to, high, climb, brush) {
    const { position: p, heading, speed } = from,
      away = Math.hypot(to.x - p.x, to.z - p.z),
      drop = p.y - to.y;
    const seconds = 1.3 + Math.min(Math.hypot(away, drop) / 11, 2.6 + Math.hypot(away, drop) / 70) + climb / 14,
      out = new Vector3();
    const vx = Math.sin(heading) * speed * seconds,
      vz = Math.cos(heading) * speed * seconds;
    const way = (t) => {
      const b = t * (1 - t) * (1 - t),
        e = t * t * (3 - 2 * t),
        late = high ? Math.max(0, (t - 0.45) / 0.55) : t;
      const d = high ? Math.min(1, t / 0.62) : t,
        s = high ? d * d * (3 - 2 * d) : e,
        g = high ? d * (1 - d) * (1 - d) * 0.62 : b;
      const down = late * late * (3 - 2 * late),
        rise = climb * Math.sin(Math.PI * t) ** 2;
      return out.set(p0.x + (to.x - p0.x) * s + vx * g, p0.y + (to.y - p0.y) * down + rise, p0.z + (to.z - p0.z) * s + vz * g);
    };
    const p0 = p.clone();
    let touched = 0;
    for (let i = 1; i <= 40; i++) {
      const { x, y, z } = way(i / 40);
      if (!space.free(x, Math.max(y, ctx.heightAt(x, z) + OVER_FLOOR), z) && ++touched > brush) return null;
    }
    return { at: to, seconds, way };
  }

  /** Things and people within reach of this place, the nearest first. */
  function company({ position: p }) {
    const things = [...ctx.explore.things].filter((t) => t.kind !== 'mount' && (t.when?.() ?? true));
    const places = things
      .map((t) => ctx.explore.placeOf(t))
      .filter(Boolean)
      .map(({ x, y, z }) => ({ x, z, high: y - ctx.heightAt(x, z), away: Math.hypot(x - p.x, z - p.z) }));
    return places
      .filter(({ high, away }) => away < TAKES_YOU_TO && high < 2.4)
      .sort((a, b) => a.away - b.away)
      .slice(0, 4);
  }

  /** Where to come down from here: { at, heading, seconds, way }, or null. */
  function landing(from) {
    const tryAt = (x, z, heading, climbs, brush) => {
      const found = lies(x, z, heading, from, climbs, brush);
      return found && { ...found, heading };
    };
    for (const at of company(from)) {
      const bearing = Math.atan2(from.position.x - at.x, from.position.z - at.z);
      for (const off of [0, 0.7, -0.7, 1.4, -1.4]) {
        const a = bearing + off,
          away = 2.7;
        const found = tryAt(at.x + Math.sin(a) * away, at.z + Math.cos(a) * away, wrapAngle(a + Math.PI));
        if (found) return found;
      }
    }
    const { position: p, heading, speed } = from,
      lead = Math.min(8, speed * 0.7);
    for (const r of RINGS) {
      for (let i = 0; i < (r ? 12 : 1); i++) {
        const a = heading + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 6);
        const x = p.x + Math.sin(heading) * lead + Math.sin(a) * r,
          z = p.z + Math.cos(heading) * lead + Math.cos(a) * r;
        const found = tryAt(x, z, r ? a : heading);
        if (found) return found;
      }
    }
    return onTheRoad(p, tryAt);
  }

  /** Over roofs and rocks there is nowhere to stand, so the carpet takes you to the nearest free piece of road. */
  function onTheRoad(p, tryAt) {
    const { road } = ctx.layout,
      spots = [];
    for (let i = 1; i < road.length; i++) {
      const [ax, az] = road[i - 1],
        [bx, bz] = road[i],
        n = Math.ceil(Math.hypot(bx - ax, bz - az) / 6);
      for (let k = 0; k < n; k++) {
        const x = ax + ((bx - ax) * k) / n,
          z = az + ((bz - az) * k) / n;
        spots.push({ x, z, heading: Math.atan2(bx - ax, bz - az), away: Math.hypot(x - p.x, z - p.z) });
      }
    }
    spots.sort((a, b) => a.away - b.away);
    // under the awnings of a full street there may be no clear way: better to brush past the cloth than never to come down
    for (const [list, brush] of [[spots, 0], ...BRUSHES.map((n) => [spots.slice(0, 24), n])]) {
      for (const { x, z, heading } of list) {
        const found = tryAt(x, z, heading, CLIMBS, brush);
        if (found) return found;
      }
    }
    return null;
  }

  /** Whether the carpet could fly off from here: to one side, or straight up out of a lane or a yard. */
  function open({ x, y, z }) {
    const up = Array.from({ length: WAY_OUT * 2 }, (_, i) => y + i / 2).every((over) => space.free(x, over, z));
    return (
      up ||
      Array.from({ length: 16 }, (_, i) => (i / 8) * Math.PI).some((a) => {
        for (let s = 1; s < WAY_OUT; s += 0.7) if (!space.free(x + Math.sin(a) * s, y + s * 0.03, z + Math.cos(a) * s)) return false;
        return true;
      })
    );
  }

  /** Where the carpet can wait in the air to be stepped on. stand: your feet, or the saddle. */
  function beside(stand, heading) {
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, 3.1]) {
      const a = heading + off,
        x = stand.x + Math.sin(a) * 1.55,
        z = stand.z + Math.cos(a) * 1.55;
      for (const y of [stand.y + OVER_FLOOR, stand.y + 1.7]) {
        const at = new Vector3(x, y, z);
        if (space.free(x, y, z) && open(at)) return { at, heading: a };
      }
    }
    return null;
  }

  return { landing, beside, STEP_OFF };
}

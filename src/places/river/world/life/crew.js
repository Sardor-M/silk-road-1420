import { LAYOUT } from '../../layout.js';

const { ferry: F } = LAYOUT,
  PI = Math.PI;
/** Metres they walk along the deck with the rope, and where the walk begins. */
const WALK = 6.4,
  FROM = -3.3;
const HAUL_Z = 1.99,
  BACK_Z = 1.76,
  ASTERN = 4.72;
/** Never faster than a man walks, also when the timetable jumps. */
const PACE = 2.3;
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt)),
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * The ferrymen. Two take turns: each grips the rope near the bow and walks aft with it, so that his feet stay over one
 * spot of the river while the boat slides forward under him; then he goes back along the deck for the next pull.
 * The third steers with a staff. They are ordinary people of the crowd; this says where they stand and how they move.
 */
export function createCrew(ctx, spots, crossing) {
  const s = crossing.state;
  let men = null,
    clips = null;

  function find() {
    const { people, clips: moves } = ctx.modules.people ?? {};
    if (!people?.length) return;
    clips = moves;
    men = spots.map((spot) => people.find((p) => p.spot === spot.id)).filter(Boolean);
    men.forEach((p, i) => Object.assign(p, { deck: p.x - F.north, across: p.z - F.z, crew: i, attentive: i === 2, restless: Infinity }));
  }

  function play(p, name) {
    const clip = clips[name];
    if (p.clipFirst === name && p.clip === clip) return;
    // the fields by which src/actors/people/poses.js fades from one movement to the next
    Object.assign(p, { clipFirst: name, before: p.clip, beforePhase: p.phase, beforeRate: p.rate, clip, clipName: name, fade: 0 });
  }

  /** The man at the stern. PI looks out over the crossing camels' side. */
  function steer(p, way, moving) {
    const astern = (way || -s.side) > 0 ? -ASTERN : ASTERN;
    return {
      deck: s.phase === 'docked' ? astern : p.deck,
      across: HAUL_Z,
      clip: 'lean_staff',
      heading: moving ? (way * PI) / 2 : PI * 0.8,
    };
  }
  /** Where in his round he is: the first half hauling, the second half going back for the rope. */
  function haul(p, way, moving) {
    if (!moving) {
      const deck = s.phase === 'docked' ? [-1.6, 1.4][p.crew] : p.deck;
      return { deck, across: HAUL_Z, heading: PI, clip: ['stand_clasped', 'stand_behind'][p.crew] };
    }
    const gone = Math.abs(s.x - (s.to > 0 ? F.south : F.north)),
      round = (gone / WALK + p.crew) % 2,
      hauling = round < 1;
    return {
      deck: -way * (FROM + WALK * (hauling ? round : 2 - round)),
      across: hauling ? HAUL_Z : BACK_Z,
      heading: ((hauling ? -way : way) * PI) / 2,
      clip: hauling ? 'walk_hold' : 'walk',
    };
  }

  function move(p, dt, { deck, across, heading, clip }, moving) {
    const step = Math.max(-PACE * dt, Math.min(PACE * dt, deck - p.deck)),
      strolls = !moving && Math.abs(step) > 0.3 * dt;
    p.deck += step;
    p.across = damp(p.across, across, 4, dt);
    p.heading += wrap((strolls ? (Math.sign(step) * PI) / 2 : heading) - p.heading) * (1 - Math.exp(-7 * dt));
    p.travelled += Math.abs(step);
    play(p, strolls ? 'walk' : clip);
  }

  return {
    update(dt) {
      if (!men) {
        find();
        return;
      }
      // way: +1 toward the north bank
      const way = s.phase === 'docked' ? 0 : s.to,
        moving = s.phase === 'crossing' && Math.abs(s.speed) > 0.08;
      for (const p of men) {
        if (!p.company) move(p, dt, (p.crew === 2 ? steer : haul)(p, way, moving), moving);
        // the crowd puts people on heightAt, which is the deck here
        Object.assign(p, { lift: 0, x: s.x + p.deck, z: F.z + p.across });
      }
    },
  };
}

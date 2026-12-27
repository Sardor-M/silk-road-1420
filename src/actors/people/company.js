import { Vector3 } from 'three/webgpu';
import { clamp, damp, turnTo, wrap } from './motion.js';

const NOTICE = 9.5,
  GREET = 3.4,
  MEET = 1.6,
  ACROSS = 2.6,
  ACQUAINTED = 26; // metres; seconds until somebody greets again
/** A flying carpet is seen from further off, and nobody is too shy to wave at it. */
const AMAZED = { notice: 30, greet: 24, shy: 0.2, low: 8 };
/** Whoever it brushes over bends down: metres to the side, metres above the head, metres a second. */
const DUCK = { near: 2.4, over: 2.2, speed: 5 };
const EMPTY_HANDED = new Set([
  'walk',
  'walk_folded',
  'walk_behind',
  'stand',
  'stand_clasped',
  'stand_behind',
  'talk',
  'talk_both',
  'listen',
  'sell',
  'buy',
  'story',
]);
const SPEECH = ['talk', 'talk_both', 'story'];

/**
 * What people make of the visitor: they look, nod, lay a hand on the heart, and stop to talk when asked.
 * `visitor` is where the visitor's eyes are, on foot or on the camel; null when nobody is there.
 */
export function createCompany({ people, crowd, clips, r, ground }) {
  const visitor = { at: new Vector3(), x: 0, z: 0, speed: 0, onFoot: false, flying: false, low: false, there: false };
  const handsFree = (p) => p.clipFirst.startsWith('sit') || (!p.props.length && EMPTY_HANDED.has(p.clipFirst));
  const seated = (p) => p.clipFirst.startsWith('sit');

  /** The movement that suits what somebody is doing when nothing special happens. */
  function resume(p) {
    if (!p.company || !handsFree(p)) crowd.play(p, p.idle ?? p.clipFirst);
    else if (p.speaking) crowd.play(p, seated(p) ? 'sit_talk' : r.pick(SPEECH));
    else crowd.play(p, seated(p) ? 'sit' : 'listen');
  }

  /** Another movement for a while, then back to work. */
  function borrow(p, clip, seconds = clips[clip].seconds * 0.96) {
    p.mood = seconds;
    crowd.play(p, clip, 0);
  }

  function greet(p) {
    if (!p) return false;
    p.warmth = 1;
    p.nodding = 1;
    p.greeted = ACQUAINTED;
    if (handsFree(p) && !p.walks && !p.pacing && !p.fleeing) borrow(p, seated(p) ? 'sit_bow' : 'bow');
    return true;
  }

  function attend(p, mode) {
    p.company = mode;
    p.speaking = mode === 'talk';
    p.greeted = ACQUAINTED;
    p.warmth = 0.45;
    // a greeting is finished first, unless there is something to say
    if (mode === 'listen' && p.mood) return;
    p.mood = 0;
    resume(p);
  }

  function release(p) {
    if (!p?.company) return;
    p.company = null;
    p.speaking = false;
    p.warmth = 0;
    p.talkLeft = 0;
    p.settled = false;
    if (!p.walks && !p.pacing) resume(p);
  }

  /** The person at a spot with this id, or the one nearest to a position. */
  function find(where, reach = Infinity) {
    if (typeof where === 'string') return people.find((p) => p.spot === where) ?? null;
    let best = null,
      least = reach;
    for (const p of people) {
      if (p.puppet) continue;
      const d = Math.hypot(p.x - where.x, p.z - where.z);
      if (d >= least) continue;
      least = d;
      best = p;
    }
    return best;
  }

  function talk(p, { seconds = Infinity } = {}) {
    attend(p, 'talk');
    p.talkLeft = seconds;
  }
  const listen = (p) => attend(p, 'listen');
  const headOf = (p, out = new Vector3()) => out.copy(p.eyes);

  /** Whoever faces a place from a little further off, such as a shopkeeper behind the counter. */
  function facing(place) {
    const at = (p) => Math.hypot(place.x - p.x, place.z - p.z);
    const turned = (p) => Math.abs(wrap(Math.atan2(place.x - p.x, place.z - p.z) - (p.home?.heading ?? p.heading)));
    const near = people.filter((p) => !p.walks && at(p) < ACROSS && turned(p) < 1.05);
    return near.sort((a, b) => at(a) - at(b))[0] ?? null;
  }

  /** A conversation with whoever stands within reach. */
  function meet({ x, z, id }) {
    const p = (id && find(id)) || find({ x, z }, MEET) || facing({ x, z });
    if (!p) return null;
    greet(p);
    p.company = 'listen';
    return { person: p, face: p.eyes, speak: () => talk(p), listen: () => listen(p), leave: () => release(p) };
  }

  /** Somebody in conversation stands still and faces the visitor; the seated only turn their head. */
  function keepCompany(p, dt) {
    p.speed = 0;
    if (p.talkLeft > 0 && (p.talkLeft -= dt) <= 0) {
      listen(p);
      return;
    }
    if (seated(p)) return;
    const off = wrap(Math.atan2(visitor.x - p.x, visitor.z - p.z) - p.heading);
    if (Math.abs(off) > 0.35) {
      turnTo(p, p.heading + off, 2.2, dt);
      p.turned = true;
    }
    if ((p.walks || p.pacing) && !p.mood) crowd.play(p, p.props.length ? p.clipFirst : p.speaking ? 'talk' : 'listen');
  }

  function firstSight(p, d) {
    const free = handsFree(p) && !p.walks && !p.pacing && !seated(p) && p.outfit !== 'guard' && !p.fleeing;
    if (!visitor.onFoot) {
      if (p.seenOnce || d > (visitor.flying ? AMAZED.greet : 7.5)) return;
      p.seenOnce = true;
      const shy = visitor.flying ? AMAZED.shy : p.child ? 0.35 : 0.68;
      if (free && p.friendly > shy) borrow(p, p.friendly > 0.84 ? 'laugh' : 'wave', r.range(3.2, 5.5));
    } else if (d < GREET && !(p.greeted > 0)) {
      p.greeted = ACQUAINTED;
      if (p.friendly > 0.35) greet(p);
      else p.nodding = 1;
    }
  }

  function duck(p, d) {
    const over = visitor.at.y - p.eyes.y;
    if (!visitor.flying || p.mood || visitor.speed < DUCK.speed || d > DUCK.near + visitor.speed * 0.25 || over > DUCK.over) return;
    if (handsFree(p) && !p.fleeing) borrow(p, seated(p) ? 'sit_bow' : 'bow');
  }

  function notice(p, dt) {
    const dx = visitor.x - p.x,
      dz = visitor.z - p.z,
      d = Math.hypot(dx, dz),
      yaw = wrap(Math.atan2(dx, dz) - p.heading);
    const reach = visitor.flying ? AMAZED.notice : NOTICE;
    const sees = visitor.there && (p.company || (p.attentive && d < reach && Math.abs(yaw) < 1.9));
    let want = 0;
    p.greeted = Math.max(0, (p.greeted ?? 0) - dt);
    p.nodding = Math.max(0, (p.nodding ?? 0) - dt / 0.9);
    if (sees) {
      // nobody stares: the head turns away now and then, unless the two are talking
      p.glance = (p.glance ?? r.range(1, 5)) - dt;
      if (p.glance < -1.4) p.glance = r.range(2.5, 7);
      const away = !p.company && p.glance < 0;
      want = away ? 0.15 : Math.min(1, (reach - d) / 2.5) * 0.92;
      const rise = Math.atan2(visitor.at.y - p.eyes.y, Math.max(d, 0.7));
      p.lookYaw = damp(p.lookYaw, clamp(yaw, -1.15, 1.15), 6, dt);
      p.lookPitch = damp(p.lookPitch, -rise * 0.9 + 0.24 * Math.sin(p.nodding * Math.PI) ** 2, 9, dt);
      p.gaze.at = away || p.attention < 0.1 ? null : visitor.at;
      if (Math.abs(yaw) < 1.3) firstSight(p, d);
    } else {
      p.gaze.at = p.partner && Math.hypot(p.partner.x - p.x, p.partner.z - p.z) < 2 ? p.partner.eyes : null;
    }
    duck(p, d);
    if (d > 45) p.seenOnce = false;
    if (!p.company) p.warmth = damp(p.warmth, sees && d < GREET ? 0.25 * p.friendly : 0, 0.5, dt);
    p.attention = damp(p.attention, want, want > p.attention ? 3.5 : 1.8, dt);
    if (p.mood) {
      p.mood = Math.max(0, p.mood - dt);
      if (!p.mood && !p.fleeing) resume(p);
    }
    // those at work with each other speak in turn
    if (!p.company && !p.puppet)
      p.speaking = (p.clipName === 'talk' || p.clipName === 'talk_both' || p.clipName === 'story') && p.partner !== null;
  }

  function see({ player, camera }, staged) {
    visitor.there = staged || !!player;
    visitor.onFoot = staged || !!player?.onFoot;
    visitor.flying = !staged && !!player?.flying;
    if (visitor.onFoot || visitor.flying) visitor.at.copy(camera.position);
    else if (player) visitor.at.set(player.position.x, player.position.y + 2.5, player.position.z);
    visitor.x = visitor.at.x;
    visitor.z = visitor.at.z;
    visitor.speed = player?.speed ?? 0;
    visitor.low = visitor.flying && player.position.y - ground(visitor) < AMAZED.low;
  }

  return { visitor, see, notice, keepCompany, find, greet, talk, listen, release, headOf, meet };
}

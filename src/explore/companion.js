import { clamp, wrapAngle } from '../actors/camel/math.js';
import { findWay } from '../ride/route.js';

const LIE_DOWN = 2.7,
  GET_UP = 2.5; // seconds
const BESIDE = 1.12; // metres from the camel's middle to where you climb down
const NEAR = 2.5,
  FAR = 12; // how close it comes when called, and from where it hurries
const AWAY = 45,
  SOON = 12; // metres: from further away it does not walk the whole way
const OUT_OF_SIGHT = [24, 18, 12, 9]; // metres behind you
const LOST = 9; // seconds without getting closer after which it starts from a nearer place
const REST = { throttle: 0, steer: 0, hurry: false };
const BODY = [0.8, 0.1, -0.6];

/** Your camel while you are on foot: it lies and waits, follows you with its eyes, and comes when it is called. */
export function createCompanion(ctx, rider) {
  const { state } = rider,
    drive = { ...REST };
  const solid = BODY.map(() => ({ type: 'circle', x: 0, z: 0, r: 0.52 }));
  let want = 0,
    called = false,
    hasty = false,
    now = REST,
    way = [],
    replan = 0,
    best = Infinity,
    stuck = 0;
  state.lie = 0;

  const distance = (p) => Math.hypot(p.x - state.position.x, p.z - state.position.z);
  const freeAt = ({ x, z }) => !ctx.collision.resolveOnFoot({ x, z }, 0.27, { bounds: ctx.place.foot?.playable });

  /** A free place to stand beside the camel, on the side you look toward if possible. */
  function beside(turn = 0) {
    const { position: p, heading: h } = state,
      first = turn < 0 ? -1 : 1;
    const spots = [first, -first].flatMap((side) =>
      [0.1, 0.6, -0.5].map((ahead) => ({
        side,
        x: p.x + Math.cos(h) * side * BESIDE + Math.sin(h) * ahead,
        z: p.z - Math.sin(h) * side * BESIDE + Math.cos(h) * ahead,
      })),
    );
    return spots.find(freeAt) ?? null;
  }

  function follow(dt, visitor) {
    const d = distance(visitor);
    if (d < NEAR) {
      called = false;
      way = [];
      return REST;
    }
    replan -= dt;
    if (replan <= 0) {
      way = findWay(state.position, visitor, ctx.collision);
      replan = 1.6;
    }
    while (way.length > 1 && distance(way[0]) < 2.2) way.shift();
    if (d < best - 0.5) {
      best = d;
      stuck = 0;
    } else stuck += dt;
    if (stuck > LOST) skipAhead(visitor);
    const goal = way[0] ?? visitor,
      turn = wrapAngle(Math.atan2(goal.x - state.position.x, goal.z - state.position.z) - state.heading);
    drive.steer = clamp(turn * 2.4, -1, 1);
    drive.throttle = Math.abs(turn) > 1 ? 0 : clamp((d - 1.6) / 2.5, 0.35, 1);
    drive.hurry = d > (hasty ? NEAR * 2 : FAR) && Math.abs(turn) < 0.5;
    return drive;
  }

  /** A camel that cannot get through waits further along the way, out of sight. */
  function skipAhead(visitor) {
    const hidden = way.filter((p) => {
      const dx = p.x - visitor.x,
        dz = p.z - visitor.z,
        d = Math.hypot(dx, dz);
      return d > 6 && (dx * Math.sin(ctx.player.heading) + dz * Math.cos(ctx.player.heading)) / d < 0.2;
    });
    const to = hidden.at(-1);
    if (to) {
      state.position.x = to.x;
      state.position.z = to.z;
    }
    stuck = 0;
    best = Infinity;
  }

  /** After a flight the camel may be far off. It then comes from round the next corner behind you. */
  function appear(visitor, most) {
    const back = ctx.player.heading + Math.PI;
    for (const far of OUT_OF_SIGHT.filter((metres) => metres < most)) {
      for (const aside of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) {
        const p = { x: visitor.x + Math.sin(back + aside) * far, z: visitor.z + Math.cos(back + aside) * far };
        if (ctx.collision.resolveOnFoot({ ...p }, 0.9, {})) continue;
        const end = findWay(p, visitor, ctx.collision).at(-1);
        if (!end || Math.hypot(end.x - visitor.x, end.z - visitor.z) > NEAR) continue;
        Object.assign(state.position, p);
        state.heading = back + aside + Math.PI;
        state.speed = 0;
        return;
      }
    }
  }

  function lie(dt) {
    if (want === state.lie || (state.lie === 0 && Math.abs(state.speed) > 0.03)) return;
    state.lie = want > state.lie ? Math.min(want, state.lie + dt / LIE_DOWN) : Math.max(want, state.lie - dt / GET_UP);
  }

  /** visitor: where you stand, or null while you ride. */
  function update(dt, visitor) {
    lie(dt);
    watch(visitor);
    place();
    now = called && visitor && state.lie === 0 ? follow(dt, visitor) : REST;
  }

  function watch(visitor) {
    const { moods } = ctx.modules.camel?.walker || {};
    if (!moods) return;
    const yaw = visitor ? wrapAngle(Math.atan2(visitor.x - state.position.x, visitor.z - state.position.z) - state.heading) : 0;
    moods.watch = visitor && distance(visitor) < 25 && Math.abs(yaw) < 2.4 ? clamp(yaw, -1.2, 1.2) : null;
  }

  /** Keeps the visitor from walking through it. */
  function place() {
    const { position: p, heading: h } = state;
    solid.forEach((s, i) => {
      s.x = p.x + Math.sin(h) * BODY[i];
      s.z = p.z + Math.cos(h) * BODY[i];
    });
  }

  return {
    solid,
    beside,
    update,
    distance,
    state,
    get drive() {
      return now;
    },
    lieDown() {
      want = 1;
      called = false;
    },
    getUp() {
      want = 0;
    },
    /** soon: you want to ride at once. */
    call(visitor, soon = false) {
      const most = soon ? SOON : AWAY;
      if (distance(visitor) > most) appear(visitor, most);
      hasty = soon;
      want = 0;
      called = true;
      replan = 0;
      best = Infinity;
      stuck = 0;
    },
    get coming() {
      return called;
    },
    get lying() {
      return state.lie > 0.98;
    },
    get standing() {
      return state.lie < 0.02;
    },
  };
}

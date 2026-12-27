/** The part of ferry.mjs that runs in the page. */
const DT = 1 / 60,
  WEST = -Math.PI / 2;
/** A camel may not stand deeper than this. */
const TOO_DEEP = -0.66;
const FORD = [
  [-168, -64],
  [-200, -63],
  [-245, -63],
];
const LINKS = [
  ['mid-river', -210, -100],
  ['the deck of a ferry that is away', -237, -80],
  ['the north berth', -180, -80],
  ['inside the reeds', 40, -20],
  ['between ferry and ford', -208, -68],
  ['outside the map', -900, 900],
];

/** Moves time on by hand and rides with the controls, as a person would. */
function createDriver({ ctx, rider }) {
  const { state } = rider,
    p = state.position,
    boat = ctx.modules.world.crossing,
    keys = ctx.input.state;
  const seen = { offGround: 0, wet: 0 };
  let t = 0;

  function step() {
    t += DT;
    if (!ctx.paused) rider.update(DT, ctx.drive || keys);
    boat.update(DT, t);
    const ground = ctx.heightAt(p.x, p.z);
    if (ground < TOO_DEEP) seen.wet++;
    seen.offGround = Math.max(seen.offGround, Math.abs(p.y - ground));
  }
  /** Seconds until `until` is true, or -1. */
  function run(seconds, until = () => false) {
    for (let i = 0; i < seconds / DT; i++) {
      step();
      if (until()) return i * DT;
    }
    return -1;
  }
  const go = (throttle = 0, steer = 0, hurry = false) => Object.assign(keys, { throttle, steer, hurry });
  function put(x, z, heading) {
    p.set(x, ctx.heightAt(x, z), z);
    Object.assign(state, { heading, speed: 0, turn: 0 });
    go();
    keys.lookX = 0;
    step();
  }
  function ride(points, { hurry = false, limit = 200 } = {}) {
    let k = 0;
    return run(limit, () => {
      if (ctx.drive) {
        go();
        return false;
      }
      const [x, z] = points[k],
        a = Math.atan2(x - p.x, z - p.z) - state.heading,
        off = Math.atan2(Math.sin(a), Math.cos(a));
      go(Math.abs(off) > 1 ? 0.2 : 1, Math.max(-1, Math.min(1, off * 2.5)), hurry);
      if (Math.hypot(x - p.x, z - p.z) < 1.5) k++;
      return k === points.length;
    });
  }
  return { state, p, boat, seen, run, go, put, ride };
}

export async function run(app) {
  const { ctx, rider, renderer } = app,
    F = ctx.layout.ferry,
    drive = createDriver(app),
    { state, p, boat, seen, go, put, ride } = drive;
  const s = boat.state,
    north = [-160, F.z - 0.4],
    south = [-258, F.z - 0.4],
    results = [];
  renderer.setAnimationLoop(null);
  await new Promise((done) => {
    setTimeout(done, 200);
  });

  const free = () => !ctx.drive,
    landed = () => drive.run(60, free),
    docked = (side) => s.phase === 'docked' && s.side === side;
  /** Rides aboard and waits until the ferry has left. */
  function board(side = 1) {
    put(...(side > 0 ? north : south), side * WEST);
    go(1);
    const took = drive.run(30, () => s.phase !== 'docked');
    go();
    return took;
  }
  function test(name, check) {
    Object.assign(seen, { offGround: 0, wet: 0 });
    let result;
    try {
      result = check();
    } catch (e) {
      result = { ok: false, threw: e.message };
    }
    const ok = result.ok && seen.wet === 0,
      at = [Math.round(p.x), Math.round(p.z)];
    results.push({ name, ...result, ok, at, phase: s.phase, side: s.side, tooDeep: seen.wet });
  }

  test('rides on, is carried over, rides off', () => {
    const on = board(),
      took = landed(),
      side = p.x,
      off = ride([south], { limit: 40 });
    return { ok: on > 0 && took > 25 && took < 45 && side < -225 && off > 0, took };
  });
  test('rides back', () => {
    ride([
      [-262, -84],
      [-275, -92],
    ]);
    const on = board(-1),
      took = landed(),
      off = ride([north], { limit: 40 });
    return { ok: on > 0 && took > 25 && off > 0, took };
  });
  test('runs on at full speed', () => {
    put(...north, WEST);
    go(1, 0, true);
    drive.run(12, () => s.phase !== 'docked');
    const place = p.x - s.x;
    landed();
    return { ok: Math.abs(place) < 6 && p.x < -225, place };
  });
  test('stops half on, the ferry waits, backs off', () => {
    put(...north, WEST);
    go(1);
    drive.run(30, () => p.x < F.north + F.length / 2 + 1);
    go();
    drive.run(12);
    const waits = s.phase === 'docked';
    go(-1);
    drive.run(14);
    return { ok: waits && p.x > -172 && free(), waits };
  });
  test('holds every key under way', () => {
    board();
    let farthest = 0;
    for (let i = 0; i < 60; i++) {
      go((i % 3) - 1, (i % 5) - 2, i % 2 > 0);
      drive.run(0.4);
      farthest = Math.max(farthest, Math.abs(p.z - F.z), Math.abs(p.x - s.x));
    }
    go();
    landed();
    return { ok: farthest < 5 && free(), farthest };
  });
  test('reset in the middle of the river', () => {
    board();
    drive.run(15);
    rider.reset();
    drive.run(2);
    go(1);
    drive.run(3);
    const walked = Math.hypot(p.x, p.z);
    return { ok: free() && walked > 1 && walked < 12 && docked(1) };
  });
  test('reset while the ramp goes up', () => {
    board();
    drive.run(0.5);
    rider.reset();
    drive.run(3);
    return { ok: free() && docked(1) };
  });
  test('pause in the middle of the river', () => {
    board();
    drive.run(15);
    const { x } = s;
    ctx.paused = true;
    drive.run(20);
    const still = s.x === x;
    ctx.paused = false;
    return { ok: landed() > 0 && still && p.x < -225, still };
  });
  test('starts on the far bank, goes home by ferry', () => {
    put(-275, -92, 1);
    drive.run(1);
    const here = s.side === -1,
      on = board(-1);
    landed();
    return { ok: here && on > 0 && ride([north], { limit: 40 }) > 0, here };
  });
  test('the ferry comes back empty for a rider who took the ford', () => {
    put(-160, -80, 0);
    drive.run(1);
    const over = ride([...FORD, [-262, -70], [-262, -80]]),
      waited = drive.run(60, () => docked(-1)),
      on = board(-1);
    landed();
    return { ok: over > 0 && on > 0, over, waited };
  });
  test('ford back to the north', () => {
    put(-262, -66, -WEST);
    const over = ride([...FORD.toReversed(), [-150, -68]]);
    return { ok: over > 0, over };
  });
  test('cannot ride off an empty landing', () => {
    put(-160, -80, WEST);
    drive.run(1);
    board();
    landed();
    ride([south]);
    ride([[-262, -70], ...FORD.toReversed(), [-162, -76]], { hurry: true });
    state.heading = WEST;
    go(1);
    drive.run(15);
    return { ok: p.x > F.north };
  });
  for (const [name, x, z] of LINKS) {
    test(`link to ${name}`, () => {
      put(x, z, 1);
      drive.run(3);
      const from = [p.x, p.z],
        moved = () => Math.hypot(p.x - from[0], p.z - from[1]);
      go(1);
      drive.run(4);
      const ahead = moved();
      go(1, 1);
      drive.run(6);
      const far = Math.max(ahead, moved());
      go();
      landed();
      return { ok: far > 0.8 && !Number.isNaN(p.x), landsAt: from.map(Math.round), far };
    });
  }

  put(-160, -76, WEST);
  ctx.explore.stand({ x: F.north, z: F.z, heading: WEST });
  test('on foot: waits until the ferryman is asked, then carries the visitor', () => {
    const visitor = ctx.player.position;
    drive.run(6);
    const waits = s.phase === 'docked';
    boat.ask();
    const left = drive.run(5, () => s.phase !== 'docked'),
      took = drive.run(60, () => docked(-1));
    return { ok: waits && left > 0 && took > 25 && Math.abs(visitor.x - F.south) < 1.5, waits, took, visitor: visitor.x };
  });
  test('on foot: is not taken straight back', () => {
    drive.run(20);
    return { ok: docked(-1) };
  });
  return results;
}

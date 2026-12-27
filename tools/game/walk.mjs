/**
 * Walks through a place with real keys and measures every frame: node tools/game/walk.mjs [places…] [--wander] [--seconds=24] [--shots=folder]
 * --wander: not along the road, but into walls, stalls and people.
 */
import { open } from '../explore/browser.mjs';
import { pause } from '../browser.mjs';

const args = process.argv.slice(2),
  option = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const ALL = ['tashkent', 'river', 'steppe', 'inn', 'pass', 'samarkand'],
  places = args.filter((a) => ALL.includes(a));
const seconds = Number(option('seconds') ?? 24),
  folder = option('shots'),
  wander = args.includes('--wander');
let failed = 0;

/** Looks along the road and round whatever stands in the way, as a player does with the mouse, and writes down what happens. */
function watch(wander) {
  const { ctx } = window.__app,
    { explore } = ctx,
    road = ctx.layout.caravan ?? ctx.layout.road;
  const line = road.slice(1).flatMap(([x, z], i) => {
    const [a, b] = road[i],
      n = Math.ceil(Math.hypot(x - a, z - b));
    return Array.from({ length: n }, (_, k) => [a + ((x - a) * k) / n, b + ((z - b) * k) / n]);
  });
  const log = (window.__walk = {
    frames: 0,
    metres: 0,
    jolts: 0,
    sideways: 0,
    camera: 0,
    high: 0,
    inWall: 0,
    clips: 0,
    slide: 0,
    lift: 0,
    touching: 0,
    hidden: 0,
    stuck: 0,
    worst: {},
    prints: 0,
    steer: !wander,
  });
  const note = (name, value, by = 1) => {
    log[name] += by;
    if (Math.abs(value) > Math.abs(log.worst[name] ?? 0)) log.worst[name] = +value.toFixed(3);
  };
  ctx.events.on('step', ({ foot }) => {
    if (!foot) log.prints++;
  });
  const free = (p) => !ctx.collision.resolveOnFoot({ x: p.x, z: p.z }, 0.42, {});
  let legs = { steps: 0, way: 0, n: 0 },
    last = null,
    want = null,
    clock = 0,
    clip = null,
    turns = 0;
  const { move, see } = explore;

  explore.move = (dt) => {
    const { position: p, heading } = ctx.player;
    if (log.steer && ctx.player.onFoot && dt > 0) {
      if ((clock -= dt) <= 0) {
        clock = 0.12;
        let k = 0,
          least = Infinity;
        line.forEach(([x, z], i) => {
          const d = Math.hypot(x - p.x, z - p.z);
          if (d < least) {
            least = d;
            k = i;
          }
        });
        const [x, z] = line[Math.min(line.length - 1, k + 7)],
          way = Math.atan2(x - p.x, z - p.z);
        let cheapest = Infinity;
        for (let a = -1.5; a <= 1.5; a += 0.15) {
          let far = 0;
          while (far < 5 && free({ x: p.x + Math.sin(way + a) * (far + 0.4), z: p.z + Math.cos(way + a) * (far + 0.4) })) far += 0.4;
          const cost = Math.abs(a) + (5 - far) * 0.5;
          if (cost < cheapest) {
            cheapest = cost;
            want = way + a;
          }
        }
      }
      const off = Math.atan2(Math.sin(want - heading), Math.cos(want - heading));
      explore.look({ x: Math.max(-2.6 * dt, Math.min(2.6 * dt, off)), y: 0 });
    }
    if (wander && ctx.player.onFoot && dt > 0) {
      if ((clock -= dt) <= 0) {
        // every other time straight at somebody near, else anywhere
        clock = 1.1;
        const near = ctx.modules.people.people.filter((q) => !q.hero && !q.hidden && Math.hypot(q.x - p.x, q.z - p.z) < 9);
        const q = near[Math.floor(Math.random() * near.length)];
        want = q && ++turns % 2 ? Math.atan2(q.x - p.x, q.z - p.z) : Math.random() * 6.283;
      }
      const off = Math.atan2(Math.sin(want - heading), Math.cos(want - heading));
      explore.look({ x: Math.max(-4 * dt, Math.min(4 * dt, off)), y: 0 });
    }
    move(dt);
  };
  explore.see = (dt) => {
    see(dt);
    const me = ctx.player,
      hero = ctx.modules.people.people.find((q) => q.hero && !q.hidden),
      eye = ctx.camera.position;
    if (!me.onFoot || dt <= 0) {
      last = null;
      return;
    }
    const now = {
      x: me.position.x,
      y: me.position.y,
      z: me.position.z,
      ex: eye.x,
      ey: eye.y,
      ez: eye.z,
      yaw: Math.atan2(eye.x - me.position.x, eye.z - me.position.z),
      phase: (hero?.clipName === 'gait' ? hero.gait.phase : hero?.phase) ?? 0,
      clip: hero?.clipName,
    };
    if (last && !me.aloft) {
      const dx = now.x - last.x,
        dz = now.z - last.z,
        moved = Math.hypot(dx, dz),
        pace = Math.hypot(me.vx, me.vz);
      log.frames++;
      log.metres += moved;
      // the body goes as far as the legs want, never further
      if (moved > pace * dt * 1.35 + 0.004) note('jolts', moved / dt);
      if (pace > 0.8) {
        const across = Math.abs(dx * me.vz - dz * me.vx) / pace;
        if (!wander && across > 0.35 * pace * dt + 0.004) note('sideways', across / dt);
        if (log.steer && moved < pace * dt * 0.25) {
          note('stuck', pace - moved / dt);
          log.where = [now.x, now.z].map((v) => +v.toFixed(1)).join(', ');
        }
      }
      // what the camera does besides turning about you
      const turn =
        Math.abs(Math.atan2(Math.sin(now.yaw - last.yaw), Math.cos(now.yaw - last.yaw))) * Math.hypot(now.ex - now.x, now.ez - now.z);
      const cam = Math.hypot(now.ex - last.ex, now.ez - last.ez) - turn;
      if (cam > (pace + 5) * dt + 0.1) {
        note('camera', cam);
        log.eye = `${now.ex.toFixed(1)}, ${now.ez.toFixed(1)}, ${Math.hypot(now.ex - now.x, now.ez - now.z).toFixed(1)} m behind you, ${(dt * 1000).toFixed(0)} ms`;
      }
      if (Math.abs(now.ey - last.ey) > (wander ? 0.2 : 0.12)) {
        note('lift', now.ey - last.ey);
        log.lifted = [now.x, now.y, now.z, now.ex, now.ey, now.ez].map((v) => +v.toFixed(2)).join(' ');
      }
      const above = now.y - ctx.heightAt(now.x, now.z);
      if (above > 0.7 && !wander) {
        note('high', above);
        log.up = [now.x, now.z].map((v) => +v.toFixed(1)).join(', ');
      }
      const at = { x: eye.x, z: eye.z };
      if (eye.y - ctx.heightAt(eye.x, eye.z) < 2.2 && me.position.y - ctx.heightAt(me.position.x, me.position.z) < 0.5) {
        ctx.collision.resolveOnFoot(at, 0.1, {});
        const deep = Math.hypot(at.x - eye.x, at.z - eye.z);
        if (deep > 0.02) note('inWall', deep);
      }
      if (hero) {
        // how far the legs went, over about a third of a second, beside how far the body did
        const stride = hero.clipName === 'gait' ? hero.gait.stride : hero.clip?.stride;
        if (stride && now.clip === last.clip && !last.fresh) {
          legs.steps += ((((now.phase - last.phase) % 1) + 1) % 1) * stride * hero.height;
          legs.way += last.moved ?? 0;
          if (++legs.n === 20) {
            const share = legs.steps / Math.max(0.05, legs.way);
            if (me.speed < 2.2 && legs.way > 0.2 && Math.abs(share - 1) > 0.15) note('slide', share, 20);
            legs = { steps: 0, way: 0, n: 0 };
          }
        } else legs = { steps: 0, way: 0, n: 0 };
        if (hero.clipName !== clip) {
          note('clips', 0);
          clip = hero.clipName;
        }
        for (const q of ctx.modules.people.people) {
          if (q === hero || q.hidden) continue;
          const d = Math.hypot(q.x - me.position.x, q.z - me.position.z);
          if (d < 0.42 && Math.abs(q.y - me.position.y) < 1) {
            note('touching', 0);
            log.worst.touching = Math.min(log.worst.touching || 9, +d.toFixed(2));
            log.who = [q.outfit, q.puppet ? 'puppet' : q.fixed ? 'fixed' : q.walks ? 'walks' : 'stands'].join(' ');
          }
          if (Math.hypot(q.x - eye.x, q.z - eye.z) < 0.45 && Math.abs(q.y + 1.2 - eye.y) < 0.9) note('hidden', 1);
        }
      }
    }
    if (last) now.moved = Math.hypot(now.x - last.x, now.z - last.z);
    last = now;
  };
}

/** What may happen how often in a thousand frames, and what it means. */
const LIMITS = {
  jolts: [2, 'the body is thrown further than the legs go'],
  sideways: [25, 'the body slips sideways'],
  camera: [wander ? 30 : 4, 'the camera jumps'] /* it steps in at once when you spin round at a wall */,
  high: [0, 'you climb where nothing is'],
  lift: [3, 'the camera jumps up or down'],
  inWall: [2, 'the camera stands in a wall'],
  slide: [40, 'the feet slide'],
  touching: [4, 'you walk through somebody'],
  hidden: [15, 'somebody stands in front of the camera'],
  stuck: [40, 'you get stuck'],
};

for (const place of places.length ? places : ALL) {
  const { page, errors, close } = await open(`place=${place}&bot&game&lang=en`, { width: 1280, height: 760 });
  await page.evaluate(() => {
    const { ctx } = window.__app,
      [[x, z], [a, b]] = ctx.layout.caravan ?? ctx.layout.road;
    const at = ctx.player.position;
    const way = Math.atan2(a - x, b - z);
    // beside the camel, which stays where it is
    ctx.explore.stand({ x: at.x + Math.cos(way) * 2 + Math.sin(way) * 2, z: at.z - Math.sin(way) * 2 + Math.cos(way) * 2, heading: way });
  });
  await pause(1);
  await page.evaluate(watch, wander);
  let n = 0;
  const shot = async (name) => {
    if (folder) await page.screenshot({ path: `${folder}/${place}-${++n}-${name}.jpg`, type: 'jpeg', quality: 82 });
  };
  await pause(seconds * 0.08);
  await shot('stand');
  await page.keyboard.down('KeyW');
  await pause(seconds * 0.25);
  await shot('walk');
  await page.keyboard.down('ShiftLeft');
  await pause(seconds * 0.35);
  await shot('run');
  await page.keyboard.up('ShiftLeft');
  await pause(seconds * 0.17);
  await shot('walk');
  // back, to the sides and round, without anybody steering
  await page.evaluate(() => {
    window.__walk.steer = false;
  });
  await page.keyboard.up('KeyW');
  for (const key of ['KeyA', 'KeyS', 'KeyD']) {
    await page.keyboard.down(key);
    await pause(seconds * 0.05);
    await page.keyboard.up(key);
  }
  await shot('back');
  const it = await page.evaluate(() => window.__walk),
    bad = [];
  for (const [name, [most, words]] of Object.entries(LIMITS)) {
    const often = (it[name] * 1000) / it.frames;
    if (often > most)
      bad.push(
        `${words}: ${often.toFixed(0)} in 1000 frames, at worst ${it.worst[name]}${{ touching: ` m (${it.who})`, stuck: ` at ${it.where}`, lift: ` at ${it.lifted}`, high: ` at ${it.up}`, camera: ` at ${it.eye}` }[name] ?? ''}`,
      );
  }
  if (it.clips > seconds * (wander ? 2.5 : 0.9)) bad.push(`the movement changes ${it.clips} times`);
  if (errors.length) bad.push(...errors);
  failed += bad.length;
  console.log(`${bad.length ? 'BAD ' : 'ok  '} ${place}: ${it.metres.toFixed(0)} m, ${it.frames} frames, ${it.clips} changes of movement`);
  for (const line of bad) console.log(`       ${line}`);
  await Promise.race([close(), pause(4)]);
}
process.exit(failed ? 1 : 0);

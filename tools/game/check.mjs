/**
 * Whether every person, star, bundle and purse of the game can be reached, and whether the time given is enough.
 *   node tools/game/check.mjs [place ...]
 */
import { open } from '../explore/browser.mjs';

const PLACES = ['tashkent', 'river', 'steppe', 'inn', 'pass', 'samarkand'];
const chosen = process.argv.slice(2).length ? process.argv.slice(2) : PLACES;

async function look() {
  const { ctx } = window.__app,
    { game, carpet } = ctx,
    { plan, nav, persons } = game,
    notes = [],
    round = (v) => Math.round(v * 10) / 10;
  const until = performance.now() + 40000;
  while (!carpet.space.ready && performance.now() < until)
    await new Promise((r) => {
      setTimeout(r, 200);
    });
  const start = { x: ctx.layout.start.x, z: ctx.layout.start.z },
    flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const length = (from, to) => {
    let at = from,
      l = 0;
    for (const p of nav.way(from, to, 1e6)) {
      l += flat(at, p);
      at = p;
    }
    return { l, short: flat(at, to) };
  };
  function ground(name, [x, z], r, reach) {
    const at = { x, z },
      was = { x, z },
      pushed = ctx.collision.resolve(at, r),
      { short } = length(start, was);
    if (pushed && flat(at, was) > 0.6) notes.push(`${name} (${x}, ${z}) is inside something: try (${round(at.x)}, ${round(at.z)})`);
    if (short > reach) notes.push(`${name} (${x}, ${z}) cannot be reached: ${round(short)} m are missing`);
  }
  for (const [id, p] of Object.entries(plan.people)) {
    ground(id, [p.x, p.z], 0.5, 2.4);
    const front = { x: p.x + Math.sin(p.heading) * 2.4, z: p.z + Math.cos(p.heading) * 2.4 },
      was = { ...front };
    if (ctx.collision.resolve(front, 1.1) && flat(front, was) > 0.7) {
      const free = [];
      for (let far = 1; far < 12 && free.length < 3; far += 0.5) {
        for (let a = 0; a < 6.2; a += 0.4) {
          const at = { x: p.x + Math.sin(a) * far, z: p.z + Math.cos(a) * far };
          if (!ctx.collision.resolve({ ...at }, 2.4) && length(start, at).short < 1) {
            free.push(`(${round(at.x)}, ${round(at.z)})`);
            break;
          }
        }
      }
      notes.push(`${id} has no room for a camel in front: free near ${free.join(' ')}`);
    }
    const close = ctx.modules.people.people.filter((q) => !q.puppet && !q.walks && Math.hypot(q.x - p.x, q.z - p.z) < 1.1);
    if (close.length) notes.push(`${id} stands ${round(flat(close[0], p))} m from somebody of the crowd`);
  }
  plan.purses.forEach((p, i) => ground(`purse ${i}`, p, 0.4, 1.4));
  for (const job of plan.jobs) {
    let at = persons[job.giver],
      metres = 0;
    for (const step of job.steps) {
      const points =
        step.do === 'meet'
          ? [[persons[step.who].x, persons[step.who].z]]
          : step.do === 'escort'
            ? [step.from, step.to]
            : step.do === 'shoot'
              ? []
              : step.do === 'go'
                ? [step.at]
                : (step.gates ?? step.at ?? [step.from, ...step.route]);
      if (step.do === 'sky') {
        points.forEach(([x, y, z], i) => {
          const high = ctx.heightAt(x, z) + y;
          if (!carpet.space.free(x, high, z))
            notes.push(
              `${job.id} star ${i} (${x}, ${y}, ${z}) is inside something: free at ${round(carpet.space.above(x, high, z) - ctx.heightAt(x, z))}`,
            );
          if (i) metres += Math.hypot(x - points[i - 1][0], z - points[i - 1][2]);
        });
        continue;
      }
      points.forEach((p, i) => {
        if (step.do !== 'meet') ground(`${job.id} ${step.do} ${i}`, p, step.do === 'gather' ? 0.5 : 0.85, step.do === 'race' ? 3 : 2);
        const to = { x: p[0], z: p[1] };
        if (step.do !== 'race' || i) metres += length(at, to).l;
        at = to;
      });
    }
    const pace = job.kind === 'flight' ? 12 : 5.6;
    if (job.seconds && job.kind !== 'archery') {
      const need = metres / pace,
        share = need / job.seconds;
      if (share > 0.8 || share < 0.45)
        notes.push(`${job.id}: ${Math.round(metres)} m need about ${Math.round(need)} s, given ${job.seconds} s`);
    }
  }
  return notes;
}

let bad = 0;
async function check(place) {
  const { page, errors, close } = await open(`place=${place}&bot&game&quality=low`, { width: 640, height: 360 });
  const notes = await page.evaluate(look);
  await close();
  bad += notes.length + errors.length;
  console.log(`${place}: ${notes.length ? '' : 'all in reach'}`, notes.length ? `\n  ${notes.join('\n  ')}` : '');
}
// two at a time, or the graphics card is asked for too much
const queue = [...chosen];
await Promise.all(
  [0, 1].map(async () => {
    while (queue.length) await check(queue.shift());
  }),
);
process.exit(bad ? 1 : 0);

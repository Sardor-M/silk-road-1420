/**
 * Counts the voices in the busiest corner of a place: how many sound at once, whether whoever gives work is heard, and whether an
 * open journal silences them. Then somebody tells a story: every line is a recording, and it is over before the next one begins.
 *   node tools/game/voices.mjs [place] [en|uz]
 */
import { listen, openBrowser, pause, SITE } from '../browser.mjs';

const place = process.argv[2] ?? 'tashkent',
  lang = process.argv[3] ?? 'en',
  FADE = 0.25,
  problems = [];
const browser = await openBrowser({ protocolTimeout: 100000, defaultViewport: { width: 800, height: 450 } });
const page = await browser.newPage();
listen(page, problems);

/** Notes when each spoken line begins and ends: the recordings, and by their length the murmurs that the worker sent back. */
await page.evaluateOnNewDocument(() => {
  const lengths = new Set(),
    recorded = new WeakMap(),
    files = new WeakMap(),
    load = Response.prototype.arrayBuffer,
    decode = BaseAudioContext.prototype.decodeAudioData,
    lines = (window.__lines = []),
    { start, stop } = AudioBufferSourceNode.prototype;
  window.Worker = class extends Worker {
    constructor(...given) {
      super(...given);
      const asked = new Set(),
        post = this.postMessage.bind(this);
      this.postMessage = (message, ...more) => {
        if (message?.what === 'speak') asked.add(message.ask);
        post(message, ...more);
      };
      this.addEventListener('message', ({ data }) => {
        if (asked.has(data?.ask)) lengths.add(data.data.length);
      });
    }
  };
  Response.prototype.arrayBuffer = async function () {
    const data = await load.call(this);
    files.set(data, this.url);
    return data;
  };
  BaseAudioContext.prototype.decodeAudioData = async function (...given) {
    const file = files.get(given[0]) ?? '',
      buffer = await decode.apply(this, given);
    recorded.set(buffer, file);
    return buffer;
  };
  AudioBufferSourceNode.prototype.start = function (when = 0, ...more) {
    if (recorded.has(this.buffer) || lengths.has(this.buffer?.length)) {
      const { context } = this,
        from = Math.max(when, context.currentTime);
      window.__clock = () => context.currentTime;
      lines.push(
        (this.line = {
          from,
          to: from + this.buffer.duration / this.playbackRate.value,
          words: recorded.has(this.buffer),
          file: recorded.get(this.buffer) ?? '',
        }),
      );
    }
    return start.call(this, when, ...more);
  };
  AudioBufferSourceNode.prototype.stop = function (when = 0) {
    if (this.line) this.line.to = Math.min(this.line.to, when);
    return stop.call(this, when);
  };
});

const check = (what, right) => {
  if (!right) problems.push(what);
  console.log(`${right ? 'ok  ' : 'BAD '} ${what}`);
};
const lines = () => page.evaluate(() => window.__lines);
const greet = async (times) => {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press('KeyQ');
    await pause(0.6);
  }
};

await page.goto(`${SITE}/?place=${place}&lang=${lang}&bot&game`);
await page.waitForFunction('window.__ready', { timeout: 60000 });
await page.mouse.click(400, 200);
await pause(1.5);
await page.evaluate(() => {
  const { ctx } = window.__app,
    people = ctx.modules.people.people.filter((p) => !p.hidden);
  const crowd = (p) => people.filter((q) => Math.hypot(p.x - q.x, p.z - q.z) < 8).length;
  const { x, z } = people.reduce((a, b) => (crowd(b) > crowd(a) ? b : a));
  ctx.explore.stand({ x: x + 1.5, z: z + 1.5, heading: 0 });
});
await pause(9);
await greet(5);
await pause(5);

const heard = await lines(),
  last = Math.max(...heard.map((line) => line.to));
let most = 0;
// a voice that is cut short fades for a moment, which is not talking
for (let t = 0; t < last; t += 0.02) most = Math.max(most, heard.filter(({ from, to }) => from <= t && t < to - FADE).length);
check(`${heard.length} lines, never more than two at once (${most})`, heard.length > 2 && most <= 2);

await greet(1);
await page.keyboard.press('KeyJ');
await pause(1.2);
const talking = () => page.evaluate(() => window.__lines.filter(({ to }) => to > window.__clock()).length);
check('an open journal silences everybody', (await page.evaluate(() => window.__app.ctx.paused)) && (await talking()) === 0);
await page.keyboard.press('Escape');

const giver = await page.evaluate(() => {
  const { game, explore } = window.__app.ctx,
    id = Object.keys(game.persons).find((name) => game.plan.jobs.some((job) => job.giver === name));
  const { x, z } = game.persons[id];
  explore.stand({ x: x + 1.6, z, heading: 0 });
  return id;
});
await pause(1);
await page.evaluate(() => window.__app.ctx.game.use());
await pause(0.6);
const speaks = () => page.evaluate((id) => !!window.__app.ctx.game.persons[id].speaking, giver);
check('whoever gives work is heard, and the lips move', (await talking()) === 1 && (await speaks()));
await page.evaluate(() => window.__app.ctx.game.refuse());
await pause(0.6);
check('and falls silent when you refuse', (await talking()) === 0 && !(await speaks()));

/** The names of the recordings of this story: whoever passes by may still be heard while they fall silent. */
const story = await page.evaluate(async (language) => {
  const { explore } = window.__app.ctx;
  // a place beside somebody with a story, where nobody with work is asked first
  for (const thing of [...explore.things].filter((it) => it.kind === 'talk' && it.lines)) {
    const at = explore.placeOf(thing);
    for (let turn = 0; at && turn < 6; turn += 0.7) {
      explore.stand({ x: at.x + Math.sin(turn) * 1.5, z: at.z + Math.cos(turn) * 1.5, heading: turn + Math.PI });
      explore.face(thing.id);
      for (let i = 0; i < 12; i++) await new Promise(requestAnimationFrame);
      if (explore.focus?.id === thing.id) break;
    }
    if (explore.focus?.id === thing.id) break;
  }
  if (!explore.focus?.lines) return [];
  window.__lines.length = 0;
  const { lines: told } = explore.focus;
  void explore.touch();
  const keyOf = (text) => ([...text].reduce((n, letter) => Math.imul(n ^ letter.charCodeAt(0), 16777619), 2166136261) >>> 0).toString(36);
  return told.map((line) => keyOf(line[language]));
}, lang);
await pause(26);
const told = (await lines()).filter(({ file }) => story.some((name) => file.includes(`/${name}-`)));
check(
  `a story of ${told.length} lines in ${lang}, each said to its end`,
  told.length > 1 &&
    told.length === new Set(told.map(({ file }) => file)).size &&
    told.every(({ to }, i) => !told[i + 1] || to <= told[i + 1].from + 0.05),
);
check(
  'everybody speaks in words',
  [...heard, ...told].every(({ words }) => words),
);

await browser.close();
if (problems.length) console.log(problems.join('\n'));
process.exitCode = problems.length ? 1 : 0;

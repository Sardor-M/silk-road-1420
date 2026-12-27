/**
 * Measures the sounds, so that a change can be judged without listening to all of them.
 *   node tools/audio/check.mjs [--only sounds|scenes] [--pictures]
 * sounds: every recipe, alone. scenes: the whole mix of walks, rides and flights, rendered faster than real time.
 * Fails on clipping, constant offsets, clicks at the ends, loops that jump, silence, and scenes that are too loud or leap.
 */
import { mkdirSync } from 'node:fs';
import { RATE } from '../../src/audio/dsp.js';
import { RECIPES } from '../../src/audio/recipes/index.js';
import { ney, pitch } from '../../src/audio/recipes/instruments.js';
import { VOICES, speak } from '../../src/audio/speech.js';
import { average, describe, loudness } from './measure.mjs';
import { openPage } from './page.mjs';
import { drawSpectrogram } from './picture.mjs';
import { SCENES } from './scenes.mjs';

const args = process.argv.slice(2),
  pictures = args.includes('--pictures');
const at = args.indexOf('--only'),
  only = at < 0 ? null : args[at + 1];
const LOOPS = new Set([
  'highWind',
  'city',
  'pad',
  'wind',
  'storm',
  'flap',
  'leaves',
  'reeds',
  'lamp',
  'oven',
  'murmur',
  'stream',
  'river',
  'simmer',
  'mill',
  'crickets',
  'flies',
  'bees',
  'rushing',
  'flutter',
  'drone',
]);
const ECHOES = new Set(['square', 'lane']);
const LINE = 'He wants to measure the whole sky. Are you staying, or riding on?';
const problems = [];
if (pictures) mkdirSync('shots/audio', { recursive: true });

const say = (cells, widths) => console.log(cells.map((c, i) => String(c)[i ? 'padStart' : 'padEnd'](widths[i])).join(' '));

async function sounds() {
  const widths = [16, 7, 7, 7, 8, 7, 8, 7];
  say(['sound', 's', 'peak', 'rms', 'bright', 'harsh', 'ends', 'seam'], widths);
  const extra = Object.fromEntries(Object.keys(VOICES).map((voice) => [`voice ${voice}`, [() => speak({ text: LINE, voice })]]));
  extra['voice cross'] = [() => speak({ text: 'Forty? For this? Never!', heat: 1 })];
  extra.ney = [
    () =>
      ney(
        [
          [pitch(11), 1.4],
          [pitch(9), 0.7, 'slide'],
          [pitch(7), 2, 'turn'],
        ],
        5,
      ),
  ];
  for (const [name, list] of Object.entries({ ...RECIPES, ...extra })) {
    const all = [];
    for (const [index, make] of list.entries()) {
      const x = make(),
        d = describe(x, RATE),
        here = `${name} ${index}`;
      all.push(d);
      if (!x.every(Number.isFinite)) problems.push(`${here}: not a number`);
      if (d.peak > -2) problems.push(`${here}: peak ${d.peak.toFixed(1)} dB`);
      if (d.rms < -52) problems.push(`${here}: nearly silent`);
      if (d.dc > 0.004) problems.push(`${here}: offset ${d.dc.toFixed(4)}`);
      if (LOOPS.has(name) && d.seam > 5) problems.push(`${here}: the loop jumps`);
      if (!LOOPS.has(name) && !ECHOES.has(name) && d.click > 0.012) problems.push(`${here}: click ${d.click.toFixed(3)}`);
      if (pictures && index === 0) await drawSpectrogram([x], RATE, `shots/audio/${name.replace(' ', '-')}.png`);
    }
    const mean = (key) => all.reduce((sum, d) => sum + d[key], 0) / all.length,
      f = (v, n = 1) => v.toFixed(n);
    say(
      [
        name,
        f(mean('seconds')),
        f(mean('peak')),
        f(mean('rms')),
        f(mean('bright'), 0),
        f(mean('harsh') * 100, 0),
        f(mean('click'), 3),
        LOOPS.has(name) ? f(mean('seam')) : '',
      ],
      widths,
    );
  }
}

/** Renders a scene in the page: the same mixer and director, on a clock that runs as fast as the computer can. */
async function scenes() {
  const { page, close } = await openPage(problems),
    widths = [30, 8, 8, 8, 8, 8, 7];
  say(['scene', 'LUFS', 'loudest', 'softest', 'peak', 'leap', 'cpu'], widths);
  try {
    for (const scene of SCENES) {
      const made = await page.evaluate(async (what) => (await import('/tools/audio/stage.js')).render(what), scene);
      const channels = made.channels.map((text) => new Float32Array(Uint8Array.from(Buffer.from(text, 'base64')).buffer));
      const blocks = loudness(channels, made.rate),
        rest = blocks.slice(12),
        { low = -70, high = -12, leap = 14 } = scene;
      const peak = Math.max(...channels.map((x) => describe(x, made.rate).peak));
      const leaps = rest.map((v, i) => (i < 4 ? 0 : v - Math.max(-48, rest[i - 4])));
      const all = average(blocks),
        biggest = Math.max(...leaps),
        when = 1.2 + leaps.indexOf(biggest) / 10;
      say(
        [
          scene.name,
          all.toFixed(1),
          Math.max(...rest).toFixed(1),
          Math.min(...rest).toFixed(1),
          peak.toFixed(1),
          `${biggest.toFixed(0)}@${when.toFixed(0)}s`,
          `${(made.cost * 100).toFixed(0)}%`,
        ],
        widths,
      );
      if (peak > -0.5) problems.push(`${scene.name}: peak ${peak.toFixed(1)} dB`);
      if (all > high || all < low) problems.push(`${scene.name}: ${all.toFixed(1)} LUFS`);
      if (biggest > leap) problems.push(`${scene.name}: leaps ${biggest.toFixed(0)} dB after ${when.toFixed(1)} s`);
      const file = `shots/audio/scene-${scene.name.replaceAll(/\W+/g, '-')}.png`;
      if (pictures) await drawSpectrogram(channels, made.rate, file, { wide: 1500 });
    }
  } finally {
    await close();
  }
}

if (only !== 'scenes') await sounds();
if (only !== 'sounds') await scenes();
console.log(problems.length ? `\n${problems.join('\n')}` : '\nno problems');
process.exitCode = problems.length ? 1 : 0;

/**
 * Everything people say, written to a file for tools/voices/english.py and uzbek.py: { lang, text, voices: { name: sample } }.
 *   node tools/voices/script.mjs script.json
 */
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, parseAst } from 'vite';
import { NAMED, STREET } from './cast.mjs';

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});
const load = (path) => server.ssrLoadModule(path);
const { keyOf } = await load('/src/audio/spoken.js');
const lines = new Map(),
  unknown = new Set();

/** words: { en, uz }. who: somebody of their own, or nobody for what anybody in the street may say. */
function add(words, who) {
  const voices = who ? { [who]: NAMED[who] } : STREET;
  if (who && !NAMED[who]) unknown.add(who);
  for (const lang of ['en', 'uz']) {
    const key = `${lang} ${words[lang]}`;
    if (!lines.has(key)) lines.set(key, { lang, key: keyOf(words[lang]), text: words[lang], voices: {} });
    Object.assign(lines.get(key).voices, voices);
  }
}

/** The things of a place need a running scene, so their words are read from the source. */
function* conversations(path, known) {
  const source = parseAst(readFileSync(path, 'utf8'));
  const plain = (node) =>
    node?.type === 'ObjectExpression'
      ? Object.fromEntries(node.properties.filter((p) => p.key).map((p) => [p.key.name ?? p.key.value, p.value]))
      : {};
  const words = (node) => {
    const { en, uz } = plain(node);
    return en?.value && uz?.value ? { en: en.value, uz: uz.value } : null;
  };
  function* walk(node, id) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const it of node) yield* walk(it, id);
      return;
    }
    if (node.type === 'CallExpression' && node.callee.name === 'person') id = node.arguments[0].value;
    const own = plain(node);
    id = own.person?.value ?? own.id?.value ?? id;
    if (own.lines?.type === 'ArrayExpression') yield { id, lines: own.lines.elements.map(words).filter(Boolean) };
    else if (own.lines?.type === 'MemberExpression') yield { id, lines: known[own.lines.property.name] };
    else if (own.kind?.value === 'talk' && !own.lines && words(own.note)) yield { id, lines: [words(own.note)] };
    for (const [key, value] of Object.entries(node)) if (key !== 'type') yield* walk(value, id);
  }
  yield* walk(source.body, null);
}

const { JOBS } = await load('/src/game/jobs/index.js'),
  street = await load('/src/game/lines.js'),
  { TALK } = await load('/src/places/inn/talk.js');
const { GOODS, ends } = await load('/src/game/goods.js'),
  { SMALL_TALK } = await load('/src/audio/smalltalk.js'),
  { WORDS } = await load('/src/game/words.js');
const { STORIES } = await load('/src/places/inn/story.js');
const { LINES: MELONS } = await load('/src/places/tashkent/world/spill.js'),
  { CRY } = await load('/src/places/river/world/life/trader.js');

for (const [place, { jobs }] of Object.entries(JOBS)) {
  for (const job of jobs) {
    const giver = `${place}.${job.giver}`;
    for (const words of [job.offer, job.thanks, job.early]) if (words) add(words, giver);
    const fails = {
      late: job.seconds,
      broken: job.fragile,
      lost: job.kind === 'chase' || job.steps.some((step) => step.do === 'chase' || step.do === 'escort'),
    };
    for (const why of Object.keys(fails)) if (fails[why]) add({ en: WORDS.en[why], uz: WORDS.uz[why] }, giver);
    for (const step of job.steps) if (step.line) add(step.line, `${place}.${step.who ?? 'thief'}`);
  }
}
for (const words of [street.GREETING, ...street.CHEERS, ...street.SCOLDING, ...SMALL_TALK]) add(words);
for (const { text } of [...street.LINES, ...street.ANSWERS]) if (typeof text === 'object') add(text);
for (const words of [street.LOST_PURSE, ...GOODS.map((good) => street.tipOf(good, ends(good).dear))]) add(words);
for (const words of MELONS) add(words, 'tashkent.melonSeller');
add(CRY.text, 'river.trader');
for (const { lines: tale } of STORIES) for (const words of tale) add(words, 'inn.teller');
for (const path of globSync('src/places/*/{things.js,things/*.js}')) {
  for (const { id, lines: said } of conversations(path, TALK)) for (const words of said) add(words, `${path.split('/')[2]}.${id}`);
}
await server.close();
if (unknown.size) {
  console.error(`no voice in tools/voices/cast.mjs for: ${[...unknown].join(', ')}`);
  process.exitCode = 1;
}
const keys = new Set([...lines.values()].map(({ lang, key }) => lang + key));
if (keys.size < lines.size) throw new Error('two lines share a key');
writeFileSync(process.argv[2], JSON.stringify([...lines.values()], null, 1));
const all = [...lines.values()];
console.log(
  `${all.length} lines, ${all.reduce((n, it) => n + Object.keys(it.voices).length, 0)} recordings, ${all.reduce((n, it) => n + it.text.length, 0)} letters`,
);

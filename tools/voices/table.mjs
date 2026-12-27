/**
 * Writes src/audio/spoken.json: which lines have been recorded, by whom, and how many seconds they take.
 *   node tools/voices/table.mjs script.json      also tells what is missing, and removes recordings that nobody says any more
 */
import { execFile } from 'node:child_process';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';

const run = promisify(execFile),
  script = JSON.parse(readFileSync(process.argv[2], 'utf8')),
  table = {};
let missing = 0,
  removed = 0;
for (const lang of ['en', 'uz']) {
  const folder = `public/voices/${lang}/`,
    files = new Set(readdirSync(folder).filter((name) => name.endsWith('.mp3')));
  const wanted = script
    .filter((line) => line.lang === lang)
    .flatMap(({ key, voices }) => Object.keys(voices).map((who) => ({ key, who, file: `${key}-${who}.mp3` })));
  const seconds = new Map(),
    ready = wanted.filter(({ file }) => files.has(file));
  missing += wanted.length - ready.length;
  for (let i = 0; i < ready.length; i += 100) {
    await Promise.all(
      ready.slice(i, i + 100).map(async ({ file }) => {
        const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', folder + file]);
        seconds.set(file, Math.round(stdout * 100) / 100);
      }),
    );
  }
  table[lang] = {};
  for (const { key, who, file } of ready) (table[lang][key] ??= {})[who] = seconds.get(file);
  const said = new Set(wanted.map(({ file }) => file));
  for (const file of files)
    if (!said.has(file)) {
      rmSync(folder + file);
      removed++;
    }
}
writeFileSync(
  'src/audio/spoken.json',
  `{\n${Object.entries(table)
    .map(
      ([lang, lines]) =>
        `"${lang}": {\n${Object.entries(lines)
          .map(([key, takes]) => `"${key}": ${JSON.stringify(takes)}`)
          .join(',\n')}\n}`,
    )
    .join(',\n')}\n}\n`,
);
console.log(`${missing} missing, ${removed} removed`);
process.exitCode = missing ? 1 : 0;

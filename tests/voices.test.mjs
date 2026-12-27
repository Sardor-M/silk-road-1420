import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { SMALL_TALK } from '../src/audio/smalltalk.js';
import { keyOf } from '../src/audio/spoken.js';
import { JOBS } from '../src/game/jobs/index.js';
import { CHEERS, GREETING, LINES, SCOLDING } from '../src/game/lines.js';

const table = JSON.parse(readFileSync(new URL('../src/audio/spoken.json', import.meta.url), 'utf8'));
const AGAIN = 'run the three commands under "Recording new lines" in docs/SOUND.md';

test('every recording in the table can be fetched', () => {
  const files = Object.entries(table).flatMap(([lang, lines]) =>
    Object.entries(lines).flatMap(([key, takes]) => Object.keys(takes).map((who) => `${lang}/${key}-${who}.mp3`)),
  );
  assert.ok(files.length > 0);
  const missing = files.filter((file) => !existsSync(new URL(`../public/voices/${file}`, import.meta.url)));
  assert.deepEqual(missing, [], AGAIN);
});

test('every line of the game has been recorded in both languages', () => {
  const jobs = Object.values(JOBS).flatMap((place) => place.jobs);
  const said = jobs.flatMap(({ offer, thanks, early, steps }) => [offer, thanks, early, ...steps.map((step) => step.line)]);
  const street = [GREETING, ...CHEERS, ...SCOLDING, ...SMALL_TALK, ...LINES.map((line) => line.text)];
  const silent = [...said, ...street]
    .filter(Boolean)
    .flatMap((words) => ['en', 'uz'].filter((lang) => !table[lang][keyOf(words[lang])]).map((lang) => words[lang]));
  assert.deepEqual(silent, [], AGAIN);
});

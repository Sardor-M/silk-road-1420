import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const PUBLIC = new URL('../public/', import.meta.url);

test('the map fetches only files that exist ahead of a visit', () => {
  const lists = JSON.parse(readFileSync(new URL('atlas/files.json', PUBLIC), 'utf8'));
  const missing = Object.entries(lists).flatMap(([place, files]) =>
    files.filter((file) => !existsSync(new URL(file, PUBLIC))).map((file) => `${place}: ${file}`),
  );
  assert.deepEqual(missing, [], 'run tools/atlas/files.mjs again');
});

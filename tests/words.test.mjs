import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { parseAst } from 'vite';

/** Reads the source instead of running it, so that every pair of texts is found, wherever it stands. */
const SOURCE = new URL('../src/', import.meta.url).pathname;
const LETTERS = { cyrillic: /[\u0400-\u04FF]/, 'oʻ or gʻ with the wrong sign': /[og]['’‘`]/i };

const nameOf = ({ key }) => key.name ?? key.value;
const entries = (node) => new Map(node.properties.filter((p) => p.type === 'Property').map((p) => [nameOf(p), p.value]));
const lineOf = (code, node) => code.slice(0, node.start).split('\n').length;

function* objects(node) {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'ObjectExpression') yield node;
  for (const value of Object.values(node)) yield* Array.isArray(value) ? value.flatMap((v) => [...objects(v)]) : objects(value);
}

/** Every word of the first must have its counterpart in the second, down to the last list. */
function compare(en, uz, path, problems) {
  if (en.type === 'ObjectExpression' && uz.type === 'ObjectExpression') {
    const ours = entries(en),
      theirs = entries(uz);
    for (const key of new Set([...ours.keys(), ...theirs.keys()])) {
      if (!ours.has(key) || !theirs.has(key)) problems.push(`${path}.${key} is missing in ${ours.has(key) ? 'Uzbek' : 'English'}`);
      else compare(ours.get(key), theirs.get(key), `${path}.${key}`, problems);
    }
  } else if (en.type === 'ArrayExpression' && uz.type === 'ArrayExpression') {
    if (en.elements.length !== uz.elements.length)
      problems.push(`${path} has ${en.elements.length} lines in English, ${uz.elements.length} in Uzbek`);
    en.elements.forEach((e, i) => uz.elements[i] && compare(e, uz.elements[i], `${path}[${i}]`, problems));
  }
}

function uzbekFaults(node, path, problems) {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    for (const [what, pattern] of Object.entries(LETTERS))
      if (pattern.test(node.value)) problems.push(`${path}: ${what} in "${node.value}"`);
  }
  if (node?.type === 'TemplateElement' && LETTERS.cyrillic.test(node.value.raw)) problems.push(`${path}: cyrillic`);
  if (!node || typeof node !== 'object') return;
  for (const value of Object.values(node).flat()) if (typeof value === 'object') uzbekFaults(value, path, problems);
}

test('every text exists in English and in Uzbek', () => {
  const problems = [];
  let pairs = 0;
  for (const file of readdirSync(SOURCE, { recursive: true }).filter((name) => name.endsWith('.js'))) {
    const code = readFileSync(join(SOURCE, file), 'utf8');
    if (!/\buz\b/.test(code)) continue;
    for (const node of objects(parseAst(code))) {
      const languages = entries(node),
        en = languages.get('en'),
        uz = languages.get('uz');
      if (!en && !uz) continue;
      const place = `${file}:${lineOf(code, node)}`;
      pairs++;
      if (!en || !uz) problems.push(`${place} has only one language`);
      else compare(en, uz, place, problems);
      if (uz) uzbekFaults(uz, place, problems);
    }
  }
  assert.ok(pairs > 100, `only ${pairs} pairs found`);
  assert.deepEqual(problems, []);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { choose, fresh, moves, path, play, settled } from '../src/game/play/sowing.js';

const pebbles = ({ pits, home }) => [...pits, ...home].reduce((a, b) => a + b, 0);
const board = (pits, more = {}) => ({ ...fresh(), pits: Array.from({ length: 18 }, (_, i) => pits[i] ?? 0), ...more });

test('sowing starts in the pit itself, unless the pebble is alone', () => {
  assert.deepEqual(path(board({ 2: 3 }), 2), [2, 3, 4]);
  assert.deepEqual(path(board({ 2: 1 }), 2), [3]);
});

test('an even number on the other side is taken, an odd one is not', () => {
  const even = board({ 8: 2, 9: 1 });
  assert.equal(play(even, 8).takes, 2);
  assert.deepEqual([even.pits[9], even.home[0]], [0, 2]);
  assert.equal(play(board({ 8: 2, 9: 4 }), 8).takes, 0);
});

test('three pebbles make a tuzdik: one each, never the ninth pit, never opposite the other', () => {
  const state = board({ 8: 2, 9: 2 });
  assert.equal(play(state, 8).made, true);
  assert.equal(state.house[0], 9);
  assert.equal(play(board({ 8: 2, 9: 2 }, { house: [12, -1] }), 8).made, false);
  assert.equal(play(board({ 8: 2, 9: 2 }, { house: [-1, 0] }), 8).made, false);
  assert.equal(play(board({ 8: 10, 17: 2 }), 8).made, false);
});

test('pebbles sown into a tuzdik go to its owner', () => {
  const state = board({ 8: 3 }, { house: [-1, 0] });
  state.house = [9, -1];
  play(state, 8);
  assert.equal(state.home[0], 1);
});

test('no pebble is lost in whole games, and every game ends', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let game = 0; game < 40; game++) {
    const state = fresh();
    let turns = 0;
    while (!settled(state, 82) && turns++ < 600) {
      const list = moves(state);
      play(state, state.turn ? choose(state, { depth: 2 }, random) : list[Math.floor(random() * list.length)]);
      assert.equal(pebbles(state), 162);
    }
    assert.ok(turns < 600);
    assert.equal(pebbles(state), 162);
  }
});

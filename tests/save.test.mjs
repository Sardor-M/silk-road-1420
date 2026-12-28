import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.matchMedia ??= () => ({ matches: false });
const { repaired } = await import('../src/game/save.js');

test('a new visitor starts with nothing but the first robe', () => {
  const { money, games, owned } = repaired({});
  assert.deepEqual({ money, games }, { money: 0, games: {} });
  assert.ok(owned.includes('robe.traveller'));
});

test('what was kept comes back as it was', () => {
  const kept = {
    ...repaired({}),
    money: 85,
    games: { rams: 3 },
    cargo: { silk: 2 },
    haggled: -0.1,
    at: 'inn',
    purses: ['inn.0'],
    read: true,
  };
  assert.deepEqual(repaired(kept), kept);
});

test('damaged values are dropped, the rest stays', () => {
  const state = repaired({
    money: 'abc',
    xp: null,
    purses: null,
    owned: 'x',
    games: { rams: 9, stones: 'x', cap: 2 },
    sold: { a: NaN },
    breath: 1,
  });
  assert.equal(state.money, 0);
  assert.equal(state.xp, 0);
  assert.deepEqual([state.purses, state.games, state.sold], [[], { cap: 2 }, {}]);
  assert.ok(state.owned.includes('robe.traveller'));
  assert.equal(state.breath, 1);
  for (const odd of [null, 'hello', 7, [1, 2]]) assert.equal(repaired(odd).money, 0);
});

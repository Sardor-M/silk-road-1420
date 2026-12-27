import assert from 'node:assert/strict';
import test from 'node:test';
import { readParams } from '../src/core/params.js';
import { ROAD } from '../src/places/index.js';
import { TIME_ORDER } from '../src/sky/times.js';
import { QUALITY } from '../src/core/quality.js';

const NOTHING = readParams('');

test('without parameters everything has its default', () => {
  assert.deepEqual(NOTHING, {
    place: null,
    map: null,
    from: null,
    by: null,
    tour: false,
    lang: null,
    time: null,
    at: null,
    quality: null,
    webgl: false,
    inside: false,
    only: null,
    cam: null,
    fov: 58,
    hud: true,
    bot: false,
    game: false,
    freeze: null,
    storm: null,
    people: null,
  });
});

test('every known value is taken', () => {
  const known = {
    place: ROAD,
    map: ROAD,
    from: ROAD,
    by: ['carpet', 'camel'],
    lang: ['en', 'uz'],
    time: TIME_ORDER,
    quality: Object.keys(QUALITY),
  };
  for (const [name, values] of Object.entries(known))
    for (const value of values) assert.equal(readParams(`?${name}=${value}`)[name], value, `${name}=${value}`);
});

test('an unknown value counts as not given', () => {
  // the last ones are found on every JavaScript object
  for (const value of ['', 'foo', 'Steppe', 'null', '-1', 'constructor', '__proto__', 'toString'])
    for (const name of ['from', 'by', 'lang', 'time', 'at', 'quality', 'cam', 'fov', 'freeze', 'storm'])
      assert.equal(readParams(`?${name}=${value}`)[name], NOTHING[name], `${name}=${value}`);
});

test('an unknown place leads to the first one, an unknown map to the whole road', () => {
  assert.equal(readParams('?place=constructor').place, ROAD[0]);
  assert.equal(readParams('?place=').place, null);
  assert.equal(readParams('?map=foo').map, '');
  assert.equal(readParams('?map').map, '');
});

test('numbers must be whole sets of real numbers', () => {
  assert.deepEqual(readParams('?place=inn&at=12,-3.5,1.2').at, [12, -3.5, 1.2]);
  assert.deepEqual(readParams('?place=inn&at=12,-3.5').at, [12, -3.5]);
  for (const at of ['12', '12,x', '12,', '1,2,3,4', 'Infinity,0']) assert.equal(readParams(`?place=inn&at=${at}`).at, null, at);
  assert.equal(readParams('?at=1,2').at, null, 'a spot without its place');
  assert.deepEqual(readParams('?cam=0,3,60,0,14,0').cam, [0, 3, 60, 0, 14, 0]);
  for (const cam of ['1,2,3', '0,3,60,0,14,', '0,3,60,0,14,NaN']) assert.equal(readParams(`?cam=${cam}`).cam, null, cam);
  assert.equal(readParams('?fov=30').fov, 30);
  for (const fov of ['0', '180', '1e9']) assert.equal(readParams(`?fov=${fov}`).fov, 58, fov);
  assert.equal(readParams('?freeze=2.5').freeze, 2.5);
  assert.equal(readParams('?freeze=0').freeze, 0);
  assert.equal(readParams('?storm=0.7').storm, 0.7);
  assert.equal(readParams('?storm=99').storm, null);
});

test('switches are on when they are named, unless they are 0', () => {
  for (const name of ['tour', 'webgl', 'bot'])
    for (const [search, on] of [
      [`?${name}`, true],
      [`?${name}=1`, true],
      [`?${name}=0`, false],
    ])
      assert.equal(readParams(search)[name], on, search);
  assert.equal(readParams('?hud=0').hud, false);
  assert.deepEqual(readParams('?only=madrasa, tiles,').only, ['madrasa', 'tiles']);
  assert.equal(readParams('?only=,').only, null);
});

test('only the frame of the tour may call itself inside', () => {
  assert.equal(readParams('?inside=1').inside, false);
  assert.equal(readParams('?inside=1', { framed: true }).inside, true);
  assert.equal(readParams('', { framed: true }).inside, false);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { JOBS } from '../src/game/jobs/index.js';
import { ABOUT } from '../src/game/play/about.js';

const DO = ['go', 'meet', 'race', 'sky', 'gather', 'chase', 'escort', 'shoot'];
const all = Object.entries(JOBS).flatMap(([place, { people, jobs }]) => jobs.map((job) => ({ place, people, job })));

test('every job has its own id, which begins with its place', () => {
  assert.equal(new Set(all.map(({ job }) => job.id)).size, all.length);
  for (const { place, job } of all) assert.ok(job.id.startsWith(`${place}.`), job.id);
});

test('every job has somebody who gives it, a reward and steps the game knows', () => {
  for (const { people, job } of all) {
    assert.ok(people[job.giver], `${job.id}: who is ${job.giver}?`);
    assert.ok(job.pay > 0 && job.steps.length > 0, job.id);
    for (const step of job.steps) {
      assert.ok(DO.includes(step.do), `${job.id}: ${step.do}`);
      if (step.do === 'meet') assert.ok(people[step.who], `${job.id}: who is ${step.who}?`);
    }
  }
});

test('every text of a job is there in both languages', () => {
  for (const { job } of all)
    for (const text of [job.title, job.offer, job.thanks, ...job.steps.map((s) => s.text)])
      assert.ok(text?.en && text?.uz, `${job.id}: ${JSON.stringify(text)}`);
});

test('every place has a trader and a traditional game with its host', () => {
  for (const [place, { people, game }] of Object.entries(JOBS)) {
    assert.equal(Object.values(people).filter((p) => p.trades).length, 1, place);
    assert.ok(people[game.host]?.plays, place);
    const { title, how, fact } = ABOUT[game.id];
    for (const text of [title, how, fact]) assert.ok(text?.en && text?.uz, `${game.id}: ${JSON.stringify(text)}`);
  }
});

test('every place has one part of the letter', () => {
  for (const [place, { jobs }] of Object.entries(JOBS)) assert.equal(jobs.filter((job) => job.kind === 'story').length, 1, place);
});

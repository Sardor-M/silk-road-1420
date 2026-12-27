import * as THREE from 'three/webgpu';
import { say } from '../../explore/words.js';
import { ARCH } from '../../world/madrasa/plan.js';

const WORDS = {
  title: { en: 'Samarkand', uz: 'Samarqand' },
  text: {
    en: 'This is where the road was going. You may stop counting the days now.',
    uz: 'Yoʻl shu yerga olib kelayotgan edi. Endi kunlarni sanamasangiz ham boʻladi.',
  },
};
/** Seconds after the arrival. */
const BOW = 0.9,
  SPEAK = 3.4,
  SILENT = 11.5,
  DIM = 16,
  OVER = 26;

/**
 * The end of the whole road. The first time somebody comes up to the great arch, the lamps in it grow brighter,
 * the students turn and bow, the pigeons go up and one line is said.
 */
export function create(ctx) {
  const object = new THREE.Group(),
    { events } = ctx;
  const vault = ctx.lamps.add(new THREE.Vector3(0, 13.5, -3.2), { color: 0xffb56a, intensity: 0, range: 34, flicker: 0.05 });
  let clock = -1,
    arrived = false,
    said = 0,
    guests = [];

  const flying = () => (ctx.carpet?.state ?? 'none') !== 'none';
  const atTheArch = ({ x, z }) => Math.abs(x) < 9.4 && z < (ctx.player.onFoot ? 3.6 : 9.5) && z > -ARCH.depth;

  function begin() {
    arrived = true;
    clock = 0;
    const { x, z } = ctx.player.position;
    guests = (ctx.modules.people?.people ?? [])
      .filter((p) => !p.walks && !p.fixed && !p.raised && !p.props.length && Math.hypot(p.x - x, p.z - z) < 24)
      .map((p) => ({ p, heading: p.home.heading, after: BOW + Math.hypot(p.x - x, p.z - z) * 0.11 }));
    events.emit('ending');
    events.emit('sound at', { name: 'wings', at: new THREE.Vector3(0, 12, 0), level: 1.2 });
  }

  function greet() {
    const { x, z } = ctx.player.position;
    for (const { p, heading, after } of guests) {
      const since = clock - after;
      if (since < 0) continue;
      p.home.heading = clock < DIM ? Math.atan2(x - p.home.x, z - p.home.z) : heading;
      p.idle = since > 0.9 && since < 3.6 ? 'bow' : clock < DIM ? 'stand_clasped' : p.clipFirst;
    }
  }

  function speak() {
    const quiet = ctx.explore?.mode !== 'busy';
    if (said === 0 && clock > SPEAK && quiet) {
      said = 1;
      events.emit('caption', { title: say(WORDS.title), text: say(WORDS.text) });
    } else if (said === 1 && clock > SILENT) {
      said = 2;
      if (quiet) events.emit('caption', null);
    }
  }

  return {
    object,
    update(dt) {
      if (!arrived && ctx.player && !flying() && atTheArch(ctx.player.position)) begin();
      if (clock < 0) return;
      clock += dt;
      const rise = THREE.MathUtils.smoothstep(clock, 0, 4),
        fall = THREE.MathUtils.smoothstep(clock, DIM, OVER);
      // some of the light stays: the place has noticed that somebody came
      vault.intensity = 95 * rise * (1 - 0.55 * fall);
      greet();
      speak();
      if (clock > OVER) clock = -1;
    },
  };
}

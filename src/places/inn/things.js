import * as THREE from 'three/webgpu';
import { glazedBowl } from '../../explore/props.js';
import { drink, listen, warmHands, writeInSoot } from './actions.js';
import { camelBell, chessElephant, lapis } from './world/props.js';
import { HALT, ROADSIDE_WELL, TENTS } from './world/camps.js';
import { castAt } from './world/cast.js';
import { CHESS, STAR_BED, STORY, STAIRS } from './world/plan.js';
import { HEIGHT } from './layout.js';
import { TALK } from './talk.js';

const local = ({ x: ox, z: oz, turn }, x, y, z) => {
  const s = Math.sin(turn),
    c = Math.cos(turn);
  return new THREE.Vector3(ox + x * c + z * s, y, oz - x * s + z * c);
};

export default function things(ctx, world) {
  const place = (object, at, turn = 0) => {
    object.position.copy(at);
    object.rotation.y = turn;
    ctx.modules.explore.object.add(object);
    return object;
  };
  const people = ctx.modules.people;
  /** The face of somebody of the cast; before the first frame, where it will be. */
  const talker = (id, high) => {
    const face = new THREE.Vector3(),
      spot = castAt(id);
    return () => {
      const person = people?.find?.(id);
      if (person && people.headOf?.(person, face)) return face;
      return face.set(spot.x, world.heightAt(spot.x, spot.z) + (spot.y ?? 0) + high, spot.z);
    };
  };

  const bell = place(camelBell(), new THREE.Vector3(HALT.bell.x, 0.022, HALT.bell.z), 0.4);
  const { yurt } = TENTS,
    elephant = place(chessElephant(), local(CHESS, 0.36, 0.466, -0.02), 0.8);
  const gems = castAt('inn-gems'),
    stone = place(lapis(), new THREE.Vector3(gems.x + 0.12, 0.83, gems.z - 0.72), 0.5);
  const cup = place(glazedBowl({ radius: 0.062, height: 0.045 }), new THREE.Vector3(ROADSIDE_WELL.x + 1.05, 0.86, ROADSIDE_WELL.z + 0.55));
  const inYurt = {
    minX: yurt.x - 2.6,
    maxX: yurt.x + 2.6,
    minZ: yurt.z - 2.6,
    maxZ: yurt.z + 2.6,
    y: 0.01,
    solid: yurtWalls(yurt),
  };
  const doorOut = local(yurt, 0, 0, 3.7),
    doorIn = local(yurt, 0, 0.01, 1.55),
    knob = local(yurt, 0.55, 1.25, 2.72);
  const insideYurt = () => Math.hypot(ctx.player.position.x - yurt.x, ctx.player.position.z - yurt.z) < 2.55;
  const bed = new THREE.Vector3(STAR_BED.x + 0.1, HEIGHT.roof + 0.1, STAR_BED.z - 0.5);

  return [
    {
      id: 'camel-bell',
      kind: 'hold',
      verb: 'ring',
      at: bell.position,
      object: bell,
      showing: [0.5, 0, 0],
      name: { en: 'the camel bell', uz: 'tuya qoʻngʻirogʻi' },
      note: {
        en: 'The last camel wears it. As long as the driver in front hears it, nobody has been stolen and nobody has fallen asleep.',
        uz: 'Uni eng oxirgi tuya taqadi. Oldindagi sarbon eshitib tursa, demak hech kim oʻgʻirlanmagan va uxlab qolmagan.',
      },
      async run(_, { sound, wait }) {
        for (const pause of [0.9, 0.5, 0.7]) {
          await wait(pause);
          sound('smallbell', { at: bell.position });
        }
      },
    },
    {
      id: 'halt-fire',
      kind: 'use',
      verb: 'warm',
      at: { x: HALT.hearth.x, y: 0.62, z: HALT.hearth.z },
      reach: 2.4,
      name: { en: 'the fire', uz: 'olov' },
      note: {
        en: 'Saxaul burns slowly and hardly smokes. The desert is hot until sunset and then remembers that it has no roof.',
        uz: 'Saksovul sekin yonadi, tutuni ham kam. Choʻl kun botguncha issiq, keyin esa tomi yoʻqligini eslab qoladi.',
      },
      run: warmHands,
    },
    {
      id: 'driver',
      kind: 'talk',
      verb: 'talk',
      at: talker('inn-driver', 1.15),
      person: 'inn-driver',
      reach: 2.7,
      name: { en: 'the camel driver', uz: 'sarbon' },
      lines: TALK.driver,
    },
    {
      id: 'yurt',
      kind: 'go',
      verb: 'enter',
      at: knob,
      reach: 2.6,
      when: () => !insideYurt(),
      to: { ...doorIn, heading: yurt.turn + Math.PI },
      level: inYurt,
      name: { en: 'the felt tent', uz: 'oʻtov' },
      note: {
        en: 'Willow rods, wool and two hours of work. It smells of smoke, sheep and bread, in that order.',
        uz: 'Tol novdalari, jun va ikki soatlik ish. Avval tutun, keyin qoʻy, keyin non hidi keladi.',
      },
    },
    {
      id: 'yurt-out',
      kind: 'go',
      verb: 'open',
      at: knob,
      reach: 2.6,
      when: insideYurt,
      keep: false,
      to: { ...doorOut, heading: yurt.turn },
      name: { en: 'the tent door', uz: 'oʻtov eshigi' },
    },
    {
      id: 'grandmother',
      kind: 'talk',
      verb: 'talk',
      at: talker('inn-grandmother', 1.05),
      person: 'inn-grandmother',
      reach: 1.9,
      when: insideYurt,
      name: { en: 'the grandmother', uz: 'buvi' },
      lines: TALK.grandmother,
    },
    {
      id: 'road-well',
      kind: 'use',
      verb: 'drink',
      at: cup.position,
      reach: 2.4,
      name: { en: 'the well water', uz: 'quduq suvi' },
      note: {
        en: 'Cold, and a little salty. The well is deeper than the gate is high. Somebody counted, by dropping his hat.',
        uz: 'Sovuq, biroz shoʻr. Quduqning chuqurligi darvozaning boʻyidan ortiq. Kimdir doʻppisini tushirib, sanab koʻrgan.',
      },
      run: (_, tools) => drink(cup, tools),
    },
    {
      id: 'cook',
      kind: 'talk',
      verb: 'talk',
      at: talker('inn-cook', 1.55),
      person: 'inn-cook',
      reach: 2.8,
      name: { en: 'the cook', uz: 'oshpaz' },
      lines: TALK.cook,
    },
    {
      id: 'chess',
      kind: 'hold',
      verb: 'take',
      at: elephant.position,
      object: elephant,
      showing: [0.3, 0.4, 0],
      name: { en: 'the elephant', uz: 'fil' },
      note: {
        en: 'In this chess an elephant jumps two squares aslant, and the queen is a vizier who takes one careful step at a time.',
        uz: 'Bu shatranjda fil ikki katak qiyalab sakraydi, farzin esa vazir: har safar bir katakdan, ehtiyot bilan yuradi.',
      },
    },
    {
      id: 'gem-merchant',
      kind: 'talk',
      verb: 'talk',
      at: talker('inn-gems', 1.1),
      person: 'inn-gems',
      reach: 2.9,
      name: { en: 'the stone merchant', uz: 'tosh savdogari' },
      lines: TALK.gems,
    },
    {
      id: 'lapis',
      kind: 'hold',
      verb: 'take',
      at: stone.position,
      object: stone,
      showing: [0.4, 0.5, 0],
      reach: 2.5,
      name: { en: 'the lapis lazuli', uz: 'lojuvard' },
      note: {
        en: 'Night with a few gold stars in it. The gold is only pyrite, but nobody has told the stone.',
        uz: 'Ichida bir necha oltin yulduzi bor tun. Oltini aslida pirit, lekin toshga buni hech kim aytmagan.',
      },
    },
    {
      id: 'story',
      kind: 'sit',
      verb: 'sit',
      at: { x: STORY.x + STORY.free[0], y: 0.06, z: STORY.z + STORY.free[1] },
      heading: Math.PI - 0.12,
      name: { en: 'the free mat', uz: 'boʻsh oʻrin' },
      run: (_, tools) => listen(tools),
    },
    {
      id: 'stairs-lamp',
      kind: 'use',
      verb: 'touch',
      at: { x: STAIRS.x + 0.1, y: 1.92, z: STAIRS.z0 + 0.08 },
      reach: 2.1,
      name: { en: 'the soot above the lamp', uz: 'chiroq ustidagi qurum' },
      note: {
        en: 'Somebody wrote a name in it with a finger: Yusuf. Under it another hand has written: again.',
        uz: 'Kimdir barmogʻi bilan ismini yozibdi: Yusuf. Tagiga boshqa bir qoʻl yozib qoʻygan: yana.',
      },
      run: (_, tools) => writeInSoot({ x: STAIRS.x + 0.1, y: 1.92, z: STAIRS.z0 + 0.06 }, tools),
    },
    {
      id: 'star-pupil',
      kind: 'talk',
      verb: 'talk',
      at: talker('inn-stars', 1.6),
      person: 'inn-stars',
      reach: 2.8,
      name: { en: 'the pupil of the stars', uz: 'yulduzshunos shogird' },
      lines: TALK.stars,
    },
    {
      id: 'star-bed',
      kind: 'sit',
      verb: 'lie',
      lie: true,
      at: bed,
      heading: -Math.PI / 2,
      reach: 2.6,
      name: { en: 'the quilt under the stars', uz: 'yulduzlar ostidagi koʻrpacha' },
      note: {
        en: 'These are the names of 1420. Look around slowly.',
        uz: 'Bular 1420-yildagi nomlar. Shoshmasdan atrofga qarang.',
      },
      run: () => world.heavens.figures.show(true),
      done: () => world.heavens.figures.show(false),
    },
  ];
}

/** The round wall of the tent for people inside, its fire and the grandmother's place. */
function yurtWalls(yurt) {
  const solid = [
    { type: 'circle', ...plain(local(yurt, 0, 0, 0.25)), r: 0.42 },
    { type: 'circle', ...plain(local(yurt, 0.15, 0, -2.05)), r: 0.5 },
  ];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    solid.push({ type: 'circle', ...plain(local(yurt, Math.sin(a) * 2.75, 0, Math.cos(a) * 2.75)), r: 0.45 });
  }
  return solid;
}
const plain = ({ x, z }) => ({ x, z });

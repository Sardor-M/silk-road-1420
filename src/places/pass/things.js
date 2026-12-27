import * as THREE from 'three/webgpu';
import { flatBread } from '../../explore/props.js';
import { ball } from '../../world/bazaar/kit/shapes.js';
import { addStone, drinkFromHands, follow, lookUp, lowerBeam, stroke } from './doings.js';
import { LAYOUT } from './layout.js';
import { CAST } from './people.js';
import { BEAM, CARVING, DRINK, LOOKOUT, REST, TOLL } from './sites.js';
import { chisel } from './world/sites/carving.js';
import { BENCH } from './world/sites/toll.js';

const { cairn } = LAYOUT,
  WEST = Math.PI;

/** A point in a site's own axes, +z being its front. */
const inside = ({ x, z, heading }, floor, [a, b, c]) =>
  new THREE.Vector3(x + Math.cos(heading) * a + Math.sin(heading) * c, floor + b, z - Math.sin(heading) * a + Math.cos(heading) * c);

export default function things(ctx, { sites, herds, waterAt }) {
  const { heightAt } = ctx,
    { workshop, beam } = sites,
    wallFloor = heightAt(CARVING.x + 1, CARVING.z);
  const place = (object, at, turn = 0) => {
    object.position.copy(at);
    object.rotation.y = turn;
    ctx.modules.explore.object.add(object);
    return object;
  };
  const person = (id, high, words) => {
    const { x, y, z } = CAST.find((spot) => spot.id === id);
    return {
      id,
      kind: 'talk',
      verb: 'talk',
      person: id,
      reach: 2.6,
      at: { x, y: heightAt(x, z) + (y ?? 0) + high, z },
      ...words,
    };
  };
  const water = ({ x, z }) => new THREE.Vector3(x, waterAt(x, z) - 0.03, z);

  const tool = place(
    workshop.piece('chisel', (k) => chisel(k, 0, 0.0085, 0, 0)),
    inside(CARVING, wallFloor, [-0.75, 0.41, 0.5]),
    CARVING.heading + 1.1,
  );
  const loaf = place(flatBread(0.1), inside(REST, heightAt(REST.x, REST.z), [0.33, 0.05, 0.22]));
  const pebble = () =>
    workshop.piece('stone', (k) => k.detail(ball(0.055, 0.032, 14, 9, { wobble: 0.22, seed: 8 }), { layer: 'ground', tint: 0xb8a78e }));
  const brook = water(DRINK.brook),
    pool = water(DRINK.spring),
    kid = herds.tame;
  const letters = [
    [2.28, 1.2],
    [2.26, 1.0],
    [2.12, 1.2],
    [2.1, 0.98],
    [1.93, 0.99],
    [1.75, 1.2],
    [1.74, 0.97],
    [1.57, 1.2],
    [1.56, 0.97],
    [1.3, 0.97],
  ].map(([u, v]) => inside(CARVING, CARVING.y, [u - CARVING.wide / 2, v, 0.01]));

  return [
    person('guard', 1.6, {
      name: { en: 'the toll guard', uz: 'bojxona soqchisi' },
      lines: [
        {
          en: 'One camel, one coin. A camel with opinions, two.',
          uz: 'Bitta tuya, bitta tanga. Gapga koʻnmaydigan tuya, ikkita.',
        },
        {
          en: 'This is the only road through the mountains. Everybody in the world comes past my bench sooner or later.',
          uz: 'Togʻdan oʻtadigan yoʻl shu bitta. Dunyodagi hamma odam ertami-kechmi mening soʻrim yonidan oʻtadi.',
        },
        {
          en: 'You are a guest of the caravan? Then go, go. But fill your bottle first, the brook is free.',
          uz: 'Karvon mehmonimisiz? Unda oʻtavering. Lekin oldin idishingizni toʻldiring, soy suvi tekin.',
        },
      ],
    }),
    {
      id: 'beam',
      kind: 'use',
      verb: 'push',
      at: { x: BEAM.x + 0.5, y: beam.position.y + 0.55, z: BEAM.z },
      name: { en: 'the toll beam', uz: 'boj toʻsini' },
      note: {
        en: 'A net of stones does most of the work. The other stone is the guard, who has not moved since spring.',
        uz: 'Ogʻir ishni toʻrdagi toshlar qiladi. Yana bir tosh bor: soqchining oʻzi, bahordan beri qimirlamagan.',
      },
      run: (_, tools) => lowerBeam(beam, tools),
    },
    {
      id: 'bench',
      kind: 'sit',
      verb: 'sit',
      heading: TOLL.heading,
      at: inside(TOLL, heightAt(TOLL.x, TOLL.z), [BENCH.x + 0.5, BENCH.high, BENCH.z + 0.35]),
      name: { en: 'the toll bench', uz: 'bojxona soʻrisi' },
      note: {
        en: 'From here you see every load before it sees you. Silk going west, silver going east, and one very tired goose.',
        uz: 'Bu yerdan har bir yuk oldindan koʻrinadi. Ipak gʻarbga, kumush sharqqa ketadi, yana bitta juda charchagan gʻoz.',
      },
    },
    {
      id: 'brook',
      kind: 'use',
      verb: 'drink',
      at: brook,
      reach: 2.4,
      name: { en: 'the brook', uz: 'soy suvi' },
      note: {
        en: 'Snow, two days old and in a hurry. It tastes of stone and makes your forehead ache in the nicest way.',
        uz: 'Ikki kun oldin qor edi, endi shoshib ketyapti. Tosh taʼmi bor, peshonangizni yoqimli ogʻritadi.',
      },
      run: (_, tools) => drinkFromHands(brook, heightAt, tools),
    },
    person('shepherd', 1.55, {
      name: { en: 'the shepherd', uz: 'choʻpon' },
      lines: [
        { en: 'Forty goats and one path. They chose the wall.', uz: 'Qirqta echki, bitta soʻqmoq. Ular qoyani tanladi.' },
        {
          en: 'Look up when the sun is on the rock. The big birds wait for the warm air, and I wait for the goats.',
          uz: 'Qoyaga quyosh tushganda tepaga qarang. Katta qushlar iliq havoni kutadi, men esa echkilarni.',
        },
        {
          en: 'If small stones fall, stand still. If a big one falls, you will know what to do.',
          uz: 'Mayda tosh tushsa, qimirlamang. Kattasi tushsa, nima qilishni oʻzingiz bilib olasiz.',
        },
      ],
    }),
    {
      id: 'goat',
      kind: 'use',
      verb: 'stroke',
      reach: 2.2,
      at: () => new THREE.Vector3(kid.x, kid.y + 0.42, kid.z),
      name: { en: 'the resting goat', uz: 'dam olayotgan echki' },
      note: {
        en: 'Warm, wiry, and smelling of every herb on the mountain. It goes on chewing. You have been accepted.',
        uz: 'Iliq, juni qattiq, togʻdagi hamma oʻtning hidi bor. Kavshashda davom etyapti. Demak, sizni qabul qildi.',
      },
      run: (_, tools) => {
        const back = { x: Math.sin(kid.heading) * 0.22, z: Math.cos(kid.heading) * 0.22 },
          y = kid.y + 0.42;
        return stroke({ x: kid.x + back.x, y, z: kid.z + back.z }, { x: kid.x - back.x, y, z: kid.z - back.z }, tools);
      },
    },
    person('carver', 1.55, {
      name: { en: 'the stone carver', uz: 'toshtarosh' },
      lines: [
        {
          en: 'Nothing is written here yet. First the wall must learn to be flat. That takes longer than the writing.',
          uz: 'Bu yerda hali hech narsa yozilmagan. Avval devor tekis boʻlishni oʻrganishi kerak. Bu yozishdan ham uzoq ish.',
        },
        {
          en: 'Whose words? Whoever pays. Stone does not ask, and I ask only once.',
          uz: 'Kimning soʻzi? Kim haq toʻlasa, oʻshaniki. Tosh soʻramaydi, men esa bir marta soʻrayman.',
        },
        {
          en: 'A gate like this one will not stay silent. Come back in a few years and read it.',
          uz: 'Bunday darvoza jim turmaydi. Bir necha yildan keyin keling, oʻqiysiz.',
        },
      ],
    }),
    {
      id: 'chisel',
      kind: 'hold',
      verb: 'take',
      object: tool,
      at: tool.position,
      showing: [0.5, 1.1, 0],
      material: 'metal',
      name: { en: 'the chisel', uz: 'iskana' },
      note: {
        en: 'Still warm from the hand. The head has opened like a mushroom, one blow at a time.',
        uz: 'Hali qoʻl issigʻi bor. Boshi har zarbadan ozgina yoyilib, qoʻziqoringa oʻxshab qolgan.',
      },
    },
    {
      id: 'letters',
      kind: 'use',
      verb: 'touch',
      at: letters[3],
      reach: 2.5,
      name: { en: 'the first word', uz: 'birinchi soʻz' },
      note: {
        en: 'Two strokes are cut, the rest is only charcoal. Red lines, snapped with a cord, keep the words level.',
        uz: 'Ikki chiziq oʻyilgan, qolgani hali koʻmir bilan chizilgan. Ip bilan tushirilgan qizil chiziqlar soʻzlarni tekis tutadi.',
      },
      run: (_, tools) => follow(letters, tools),
    },
    person('trader', 0.85, {
      name: { en: 'the trader from Tabriz', uz: 'tabrizlik savdogar' },
      lines: [
        {
          en: 'Sit, eat. In Samarkand they will tell you their bread is better. Be polite and say nothing.',
          uz: 'Oʻtiring, yeng. Samarqandda bizning nonimiz yaxshi, deyishadi. Odob saqlang, indamang.',
        },
        {
          en: 'I have crossed this gorge eleven times. Ten times I promised it would be the last.',
          uz: 'Bu daradan oʻn bir marta oʻtdim. Oʻn martasida oxirgisi shu, deb soʻz bergandim.',
        },
        {
          en: 'Before the last rise there is a stair on the left. Climb it. Do not ask why, only thank me.',
          uz: 'Soʻnggi doʻnglikdan oldin chap tomonda zina bor. Chiqing. Nimaga demang, keyin rahmat aytasiz.',
        },
      ],
    }),
    {
      id: 'bread',
      kind: 'hold',
      verb: 'smell',
      object: loaf,
      at: loaf.position,
      showing: [1.0, 0, 0],
      material: 'cloth',
      name: { en: 'the road bread', uz: 'yoʻl noni' },
      note: {
        en: 'Baked yesterday on the steppe side. By tomorrow it will be a roof tile, and nobody will complain.',
        uz: 'Kecha dasht tomonda yopilgan. Ertaga sopolga aylanadi, lekin hech kim nolimaydi.',
      },
    },
    {
      id: 'cairn',
      kind: 'use',
      verb: 'leave',
      at: { x: cairn.x, y: heightAt(cairn.x, cairn.z) + 1.22, z: cairn.z },
      reach: 2.4,
      name: { en: 'a stone', uz: 'tosh' },
      note: {
        en: 'One for every traveller who came this far. Yours is the small one on top, still wondering how it got here.',
        uz: 'Shu yergacha kelgan har bir yoʻlovchi uchun bittadan. Sizniki eng tepadagi kichkinasi, qanday kelib qolganiga hayron.',
      },
      run: (_, tools) => addStone(pebble(), tools.vector({ x: cairn.x + 0.03, y: heightAt(cairn.x, cairn.z) + 1.17, z: cairn.z }), tools),
    },
    {
      id: 'spring',
      kind: 'use',
      verb: 'drink',
      at: pool,
      reach: 2.6,
      name: { en: 'the spring', uz: 'buloq suvi' },
      note: {
        en: 'The brook begins here, out of a crack no wider than your hand. All the green you rode through hangs on it.',
        uz: 'Soy shu yerdan, kaftdek yoriqdan boshlanadi. Siz oʻtgan butun koʻkalamzor shunga qarab turibdi.',
      },
      run: (_, tools) => drinkFromHands(pool, heightAt, tools),
    },
    ...lookout(heightAt),
    person('student', 1.6, {
      name: { en: 'the student', uz: 'talaba' },
      lines: [
        {
          en: 'There! The blue spark, left of the river. I have walked nine days for that spark.',
          uz: 'Ana! Daryoning chap tomonidagi moviy uchqun. Men oʻsha uchqun uchun toʻqqiz kun yurdim.',
        },
        {
          en: 'The Prince has built a school there, and they say he comes to the lessons himself and argues.',
          uz: 'Shahzoda u yerda madrasa qurdirgan. Aytishlaricha, darsga oʻzi kelib, bahslashar ekan.',
        },
        {
          en: 'I have prepared one question. I hope he does not know the answer.',
          uz: 'Bitta savol tayyorladim. Javobini bilmasa kerak, deb umid qilaman.',
        },
      ],
    }),
  ];
}

/** Up the stair to the ledge, down again, and a seat with the first sight of the city. */
function lookout(heightAt) {
  const { x, y, z, wide, deep, foot } = LOOKOUT,
    low = heightAt(foot.x, foot.z),
    top = { x: x + wide / 2 - 0.55, z: z + deep / 2 - 0.75 };
  const up = Math.atan2(top.x - foot.x, top.z - foot.z),
    floor = y + 0.01;
  return [
    {
      id: 'stair',
      kind: 'go',
      verb: 'climb',
      reach: 2.6,
      at: { x: foot.x - 0.5, y: low + 0.6, z: foot.z + 0.8 },
      to: { x: top.x, y: floor, z: top.z, heading: WEST },
      level: { minX: x - wide / 2, maxX: x + wide / 2 - 0.3, minZ: z - deep / 2 + 0.35, maxZ: z + deep / 2, y: floor, solid: [] },
      run: (_ctx, tools) => lookUp(tools),
      name: { en: 'the stair to the lookout', uz: 'kuzatuv joyiga zina' },
      note: {
        en: 'Beyond the river, very small: blue domes. For the first time on this road, the end of it has a shape.',
        uz: 'Daryo ortida, juda kichkina: moviy gumbazlar. Yoʻlning oxiri birinchi marta koʻzga koʻrindi.',
      },
    },
    {
      id: 'stair down',
      kind: 'go',
      verb: 'descend',
      reach: 1.6,
      at: { x: top.x + 0.5, y: floor + 0.3, z: top.z + 0.1 },
      to: { x: foot.x, y: low, z: foot.z, heading: up + Math.PI },
      name: { en: 'the stair', uz: 'zina' },
    },
    {
      id: 'ledge seat',
      kind: 'sit',
      verb: 'sit',
      heading: WEST + 0.1,
      at: { x: x + 0.2, y: y + 0.05, z: z + 0.45 },
      name: { en: 'the felt on the ledge', uz: 'tokchadagi kigiz' },
      note: {
        en: 'Every strip on the pole is somebody who sat here and could not find a word either.',
        uz: 'Tayoqdagi har bir latta shu yerda oʻtirib, soʻz topolmagan bir odamdan qolgan.',
      },
    },
  ];
}

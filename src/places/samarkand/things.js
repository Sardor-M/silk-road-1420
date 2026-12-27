import * as THREE from 'three/webgpu';
import { ladder } from '../../explore/ladder.js';
import { glazedBowl, saffron } from '../../explore/props.js';
import { CAST } from './cast.js';
import { STAIR_DOOR, STAIR_HEAD, takeStair } from './climb.js';

/** Somebody of the cast, to talk to. `eyes`: height of the face above the floor they are on. */
const person = (id, eyes, words) => ({
  id,
  kind: 'talk',
  verb: 'talk',
  person: id,
  reach: 2.7,
  at: { x: CAST[id].x, y: CAST[id].y + eyes, z: CAST[id].z },
  ...words,
});

/** The spice stall on the square: across its front, up, and toward the buyer. */
const STALL = { x: -52, z: 47, heading: 1.2 };
function atStall(across, y, forward) {
  const s = Math.sin(STALL.heading),
    c = Math.cos(STALL.heading);
  return new THREE.Vector3(STALL.x + across * c + forward * s, y, STALL.z - across * s + forward * c);
}

function saffronBowl() {
  const bowl = new THREE.Group(),
    heap = saffron();
  heap.position.y = 0.014;
  // thousands of threads, whose shadows nobody can see outside the bowl
  heap.traverse((o) => {
    o.castShadow = false;
  });
  bowl.add(glazedBowl(), heap);
  bowl.position.copy(atStall(0.4, 0.712, 0.875));
  bowl.name = 'saffron';
  return bowl;
}

/** The deck of the scaffold before the khanaqah, with the posts that stand on it. */
const DECK = { minX: -11.6, maxX: 22.6, minZ: 100.5, maxZ: 102.75, y: 5.02 };
const POSTS = Array.from({ length: 14 }, (_, i) => 22.7 - i * 2.45);
DECK.solid = POSTS.flatMap((x) => [100.7, 102.5].map((z) => ({ type: 'circle', x, z, r: 0.09 })));

export default function things(ctx) {
  const part = (find, name) => ctx.scene.getObjectByName(`find-${find}`)?.getObjectByName(name);
  const bowl = saffronBowl(),
    disc = part('astrolabe', 'disc'),
    cat = part('cat', 'cat');
  ctx.modules.explore.object.add(bowl);

  const high = () => ctx.player.position.y > 20;

  return [
    person('fruitSeller', 0.82, {
      name: { en: 'Hamid, the fruit seller', uz: 'mevafurush Hamid aka' },
      lines: [
        {
          en: 'You have come far. You look at my grapes the way a camel looks at water.',
          uz: 'Uzoqdan kelibsiz. Uzumimga tuya suvga qaragandek qarayapsiz.',
        },
        {
          en: 'Go straight on. Where the roofs end, stop for a moment. Everybody does, even those who live here.',
          uz: 'Toʻgʻriga yuring. Tomlar tugagan joyda bir toʻxtang. Hamma toʻxtaydi, shu yerliklar ham.',
        },
        { en: 'And come back tomorrow. The melons are resting today.', uz: 'Ertaga yana keling. Qovunlar bugun dam olyapti.' },
      ],
    }),
    {
      id: 'saffron',
      kind: 'hold',
      verb: 'smell',
      at: bowl.position,
      object: bowl,
      showing: [0.75, 0, 0],
      name: { en: 'the saffron', uz: 'zaʼfaron' },
      note: {
        en: 'Honey, hay and iron. It takes about 150 crocus flowers to fill a spoon, so nobody here sneezes.',
        uz: 'Asal, pichan va temir hidi. Bir qoshiqqa 150 ga yaqin gul ketadi, shuning uchun bu yerda hech kim aksirmaydi.',
      },
    },
    {
      id: 'astrolabe',
      kind: 'hold',
      verb: 'take',
      object: disc,
      at: { x: 12.72, y: 1.19, z: 2.19 },
      when: () => !!disc,
      name: { en: 'the astrolabe', uz: 'usturlob' },
      note: {
        en: 'Hang it from a finger, sight a star along the bar, and the rim tells you the hour. Held the right way up, that is.',
        uz: 'Barmoqqa osib, choʻp boʻylab yulduzni moʻljalga olsangiz, gardishi soatni aytadi. Toʻgʻri ushlasangiz, albatta.',
      },
    },
    {
      id: 'scholar',
      kind: 'talk',
      verb: 'talk',
      at: { x: -6.4, y: 1.55, z: 10.9 },
      reach: 2.6,
      name: { en: 'the student', uz: 'talaba' },
      lines: [
        { en: 'Peace be upon you. You have the look of a long road.', uz: 'Assalomu alaykum. Uzoq yoʻldan kelganga oʻxshaysiz.' },
        {
          en: 'The prince himself teaches here. He asks questions, and then he checks your sums.',
          uz: 'Bu yerda shahzodaning oʻzi dars beradi. Savol beradi, keyin hisobingizni tekshiradi.',
        },
        {
          en: 'He wants to measure the whole sky. We are still working on the courtyard.',
          uz: 'U butun osmonni oʻlchamoqchi. Biz hali hovlini oʻlchayapmiz.',
        },
      ],
    },
    person('drummer', 0.8, {
      name: { en: 'Oysha, who drums', uz: 'nogʻorachi Oysha' },
      lines: [
        {
          en: 'That is my brother up there. When I slow down, he slows down. So really it is me who is walking.',
          uz: 'Tepadagi akam. Men sekinlasam, u ham sekinlaydi. Demak, aslida men yuryapman.',
        },
        { en: 'In the middle the rope swings. I never look up then.', uz: 'Oʻrtada arqon tebranadi. Oʻshanda hech tepaga qaramayman.' },
        { en: 'The basket is for coins. He counts them from above.', uz: 'Savat tanga uchun. U yuqoridan sanab turadi.' },
      ],
    }),
    person('storyteller', 1.58, {
      name: { en: 'Boboqul, the storyteller', uz: 'qissaxon Boboqul' },
      lines: [
        {
          en: 'So Rustam lifted the stone. Sit, sit, he has been holding it since noon.',
          uz: 'Shunday qilib, Rustam toshni koʻtardi. Oʻtiring, u toshni peshindan beri koʻtarib turibdi.',
        },
        {
          en: 'Yesterday they wanted a true story. I told them of a traveller who came all the way from Tashkent on one camel.',
          uz: 'Kecha rost voqea soʻrashdi. Bitta tuyada Toshkentdan kelgan yoʻlovchini aytib berdim.',
        },
        { en: 'Nobody believed it. Tonight I will add a dragon.', uz: 'Hech kim ishonmadi. Bugun ajdaho qoʻshaman.' },
      ],
    }),
    {
      id: 'cat',
      kind: 'use',
      verb: 'stroke',
      at: { x: -44.59, y: 0.74, z: 178.94 },
      when: () => !!cat,
      name: { en: 'the cat', uz: 'mushuk' },
      note: {
        en: 'It allows this. The silk under it was sold on Tuesday, but the buyer is waiting until it wakes.',
        uz: 'Bunga ruxsat beradi. Tagidagi ipak seshanba kuni sotilgan, xaridor esa mushuk uygʻonishini kutyapti.',
      },
      run: (_, tools) => strokeCat(cat, tools),
    },
    {
      id: 'steps',
      kind: 'sit',
      verb: 'sit',
      at: { x: -3.2, y: 1.6, z: 0.95 },
      heading: 0,
      name: { en: 'the top step', uz: 'yuqori zina' },
      note: {
        en: 'The marble keeps the warmth of the day. From here the whole square passes by on its own business.',
        uz: 'Marmar kunduzgi issiqni saqlaydi. Bu yerdan butun maydon oʻz ishi bilan oʻtib turganini koʻrasiz.',
      },
    },
    person('student', 0.8, {
      name: { en: 'Qosim, in his cell', uz: 'hujradagi Qosim' },
      lines: [
        {
          en: 'Come in, mind the globe. It has no stars on it yet, and I have only until spring.',
          uz: 'Kiring, globusga ehtiyot boʻling. Hali yulduzlari yoʻq, bahorgacha tugatishim kerak.',
        },
        {
          en: 'My mother sent the quilts from Shahrisabz. They have slept more than I have.',
          uz: 'Koʻrpalarni onam Shahrisabzdan yuborgan. Ular mendan koʻproq uxlagan.',
        },
        {
          en: 'This circle is the Moon. It is wrong by the width of a hair, so I start again.',
          uz: 'Bu doira Oy. Bir soch tolasicha xato, shuning uchun boshidan chizaman.',
        },
      ],
    }),
    {
      id: 'stair',
      kind: 'use',
      verb: 'climb',
      reach: 2.6,
      when: () => !high(),
      at: { ...STAIR_DOOR, y: STAIR_DOOR.y + 1.2, z: STAIR_DOOR.z - 0.6 },
      name: { en: 'the stair to the roof', uz: 'tomga chiqadigan zina' },
      note: {
        en: 'A hundred and thirty-eight steps inside the wall. The watch and the stargazers share them, and nobody runs.',
        uz: 'Devor ichida bir yuz oʻttiz sakkiz zina. Qorovul ham, munajjim ham shu yerdan chiqadi, hech kim yugurmaydi.',
      },
      run: (_, tools) => takeStair(true, tools),
    },
    person('stargazer', 1.55, {
      name: { en: 'the stargazer', uz: 'munajjim' },
      lines: [
        { en: 'Quietly, please. I am waiting for one star, and it is shy.', uz: 'Sekinroq. Bitta yulduzni kutyapman, u uyatchan.' },
        {
          en: 'You came by that road, between the dark gardens. From here a caravan is a row of small lamps that never hurries.',
          uz: 'Siz ana oʻsha yoʻldan, qorongʻi bogʻlar orasidan keldingiz. Bu yerdan karvon shoshmaydigan mayda chiroqlar qatoridir.',
        },
        {
          en: 'We will write down where every star stands. The caravans we let go.',
          uz: 'Har bir yulduzning oʻrnini yozib chiqamiz. Karvonlar esa yoʻlida davom etaversin.',
        },
      ],
    }),
    {
      id: 'stair down',
      kind: 'use',
      verb: 'descend',
      reach: 2.6,
      keep: false,
      when: high,
      at: { ...STAIR_HEAD, x: STAIR_HEAD.x + 0.9, y: STAIR_HEAD.y + 1.2 },
      name: { en: 'the stair', uz: 'zina' },
      run: (_, tools) => takeStair(false, tools),
    },
    ...ladder(ctx, {
      id: 'scaffold',
      facing: 0,
      foot: { x: 20.6, y: 0, z: 99.3 },
      top: { x: 20.6, y: DECK.y, z: 101.4 },
      aside: { x: 21.45, y: DECK.y, z: 101.2, heading: Math.PI + 0.25 },
      level: DECK,
      up: {
        name: { en: 'the scaffold', uz: 'havoza' },
        note: {
          en: 'Poplar poles, rope and trust. The masons come up here before sunrise, while the ropes are still tight with dew.',
          uz: 'Terak xodalar, arqon va ishonch. Ustalar bu yerga tongdan oldin, arqonlar shudringdan tarang paytda chiqishadi.',
        },
      },
      down: { name: { en: 'the ladder', uz: 'narvon' } },
    }),
  ];
}

/** Three slow strokes. The cat pushes its back up against the hand. */
async function strokeCat(cat, { during, hands, sound, vector, wait }) {
  const back = vector({ x: -44.59, y: 0.8, z: 178.94 }),
    palm = { fingers: 'soft', turn: [18, -20, 78] };
  const size = cat.scale.y;
  for (const way of [-0.09, 0.1, -0.09, 0.1]) {
    const stroking = way > 0;
    hands.reach('right', back.clone().setZ(back.z + way), { ...palm, time: stroking ? 0.9 : 0.45 });
    if (stroking) sound('cloth', { at: back });
    await during(stroking ? 0.9 : 0.45, (k) => {
      cat.scale.y = size * (1 + (stroking ? 0.07 : 0.02) * Math.sin(Math.PI * k));
    });
  }
  cat.scale.y = size;
  await wait(0.2);
}

import * as THREE from 'three/webgpu';
import { ladder } from '../../explore/ladder.js';
import { flatBread } from '../../explore/props.js';
import { BAKERY, GATE, SILK, inYard } from './layout.js';
import { CAST } from './people.js';
import { cocoon } from './props.js';
import { TABLE } from './world/bakehouse.js';
import { HOUSE } from './world/bakery.js';
import { WALK } from './world/citywall.js';
import { DONKEYS } from './world/packs.js';
import { APRICOTS } from './world/roofyard.js';
import { REEL, TRAY } from './world/reeling.js';
import { SEAT } from './world/square.js';

const point = (frame, right, y, out) => ({ ...inYard(frame, right, out), y });
/** Somebody of the cast, to talk to. `eyes`: height of the face above the spot. */
const person = (id, eyes, words) => ({
  id,
  kind: 'talk',
  verb: 'talk',
  person: id,
  reach: 2.7,
  at: { x: CAST[id].x, y: (CAST[id].y ?? 0) + eyes, z: CAST[id].z },
  ...words,
});

const ARM_LENGTH = 0.62;
const ROOF = HOUSE.high + 0.06;
const roofLevel = () => {
  const half = BAKERY.w / 2 - 0.4,
    front = inYard(BAKERY, -half, HOUSE.z - 0.4),
    back = inYard(BAKERY, half, HOUSE.z - HOUSE.deep + 0.45);
  return { minX: back.x, maxX: front.x, minZ: back.z, maxZ: front.z, y: ROOF };
};
const wallLevel = { minX: GATE.x - WALK.to + 0.1, maxX: GATE.x - WALK.from, minZ: 2, maxZ: 24.6, y: WALK.y };

export default function things(ctx, world) {
  const { object } = ctx.modules.explore,
    bread = flatBread(0.13),
    silk = cocoon();
  bread.position.copy(point(BAKERY, TABLE.x + 0.16, TABLE.y + 0.012, TABLE.z + 0.22));
  silk.position.copy(point(SILK, TRAY.x + 0.12, TRAY.y + 0.03, TRAY.z + 0.1));
  object.add(bread, silk);

  const donkey = DONKEYS[0],
    withers = point(donkey, 0, 1.02, 0.42),
    apricots = point(BAKERY, APRICOTS.x + 0.55, ROOF + 0.05, HOUSE.z + APRICOTS.z);

  const [roofUp, roofDown] = ladder(ctx, {
    id: 'roof',
    facing: BAKERY.heading + Math.PI,
    foot: point(BAKERY, HOUSE.ladder, 0, HOUSE.z + 1.35),
    top: point(BAKERY, HOUSE.ladder, ROOF, HOUSE.z - 0.75),
    level: roofLevel(),
    up: {
      name: { en: 'the ladder to the roof', uz: 'tomga chiqadigan narvon' },
      note: {
        en: 'A flat roof is the best room of the house: kitchen garden, bedroom in summer, and the place to see who visits whom.',
        uz: 'Tekis tom uyning eng yaxshi xonasi: meva quritiladi, yozda uxlanadi, kim kimnikiga borgani ham koʻrinadi.',
      },
    },
    down: { name: { en: 'the ladder', uz: 'narvon' } },
  });

  const [wallUp, wallDown] = ladder(ctx, {
    id: 'wall',
    facing: -Math.PI / 2,
    foot: { x: GATE.x + 1.95, y: 0, z: 2.8 },
    top: { x: GATE.x - 1.5, y: WALK.y, z: 2.8 },
    level: wallLevel,
    aside: { x: GATE.x - 1.7, y: WALK.y, z: 3.9, heading: 1.25 },
    up: {
      name: { en: 'the ladder to the city wall', uz: 'shahar devoriga narvon' },
      note: {
        en: 'Rammed earth, a layer at a time. On one side everything you know, on the other the road.',
        uz: 'Qavatma-qavat urilgan paxsa. Bir tomonda tanish hamma narsa, narigi tomonda yoʻl.',
      },
    },
    down: { name: { en: 'the ladder', uz: 'narvon' } },
  });

  return [
    {
      id: 'bread',
      kind: 'hold',
      verb: 'smell',
      material: 'grain',
      at: bread.position,
      object: bread,
      showing: [0.8, 0, 0],
      name: { en: 'the warm bread', uz: 'issiq non' },
      note: {
        en: 'Baked against the wall of a clay oven before sunrise. For the road it is baked twice, and then it keeps for weeks.',
        uz: 'Tong otmasdan tandir devoriga yopilgan. Yoʻl uchun ikki marta pishiriladi, shunda haftalab buzilmaydi.',
      },
    },
    person('baker', 0.86, {
      name: { en: 'Zaynab, the baker', uz: 'nonvoy Zaynab xola' },
      lines: [
        {
          en: 'Come in, come in. The gate is open because my hands are full.',
          uz: 'Kiring, kiring. Qoʻlim band, shuning uchun eshik ochiq.',
        },
        {
          en: 'Forty loaves for the caravan, and two for whoever carries them.',
          uz: 'Karvonga qirqta non, koʻtarib borganga yana ikkita.',
        },
        {
          en: 'My apricots are on the roof. Eat one. I count them, but I count slowly.',
          uz: 'Tomda oʻrigim bor. Bittasini yeng. Sanab yuraman, lekin sekin sanayman.',
        },
      ],
    }),
    roofUp,
    {
      id: 'apricots',
      kind: 'use',
      verb: 'taste',
      reach: 2.6,
      at: apricots,
      name: { en: 'the dried apricots', uz: 'oʻrik qoqi' },
      note: {
        en: 'Sour first, then all of last summer. The caravan carries sacks of these, because sweet things weigh little and quarrel less.',
        uz: 'Avval nordon, keyin butun yoz taʼmi. Karvon buni qoplab oladi: shirinlik yengil, janjali ham kam.',
      },
      run: (_, tools) => tasteApricot(apricots, tools),
    },
    roofDown,
    person('silkSeller', 0.82, {
      name: { en: 'Farrukh, the silk seller', uz: 'ipakfurush Farrux' },
      lines: [
        { en: 'Touch it, touch it. Looking is what poor men do.', uz: 'Ushlab koʻring. Faqat qarash bilan ipak bilinmaydi.' },
        {
          en: 'This red took madder, patience, and one very angry wife.',
          uz: 'Bu qizilga roʻyan, sabr va xotinimning jahli ketgan.',
        },
        {
          en: 'In Samarkand they will ask double. Tell them Farrukh sends his pity.',
          uz: 'Samarqandda ikki baravar soʻrashadi. Farruxdan salom ayting.',
        },
      ],
    }),
    {
      id: 'donkey',
      kind: 'use',
      verb: 'stroke',
      at: withers,
      name: { en: 'the water donkey', uz: 'suvkash eshak' },
      note: {
        en: 'It walks from the pond to the market forty times a day and knows the way better than its owner.',
        uz: 'Kuniga qirq marta hovuzdan bozorga boradi. Yoʻlni egasidan yaxshi biladi.',
      },
      run: (_, tools) => strokeNeck(withers, donkey.heading, tools),
    },
    person('master', 1.6, {
      name: { en: 'Yusuf, the caravan master', uz: 'karvonboshi Yusuf' },
      lines: [
        {
          en: 'You are the one with the young camel? Then you ride behind me, not beside me.',
          uz: 'Yosh tuyali yoʻlovchi sizmisiz? Unda yonimda emas, orqamda yurasiz.',
        },
        {
          en: 'Nine days to Samarkand. Eight, if nobody loses a shoe, a child or his temper.',
          uz: 'Samarqandgacha toʻqqiz kun. Birov kovushi, bolasi yo sabrini yoʻqotmasa, sakkiz.',
        },
        {
          en: 'First the river, then the dry steppe. Fill your skins here, and thank me there.',
          uz: 'Avval daryo, keyin suvsiz choʻl. Meshni shu yerda toʻldiring, rahmatni oʻsha yerda aytasiz.',
        },
      ],
    }),
    {
      id: 'cocoon',
      kind: 'hold',
      verb: 'take',
      material: 'paper',
      at: silk.position,
      object: silk,
      showing: [0.4, 0.5, 0],
      name: { en: 'the cocoon', uz: 'pilla' },
      note: {
        en: 'One thread, close to a kilometre long, wound by a worm in three days. Shake it and you hear who did it.',
        uz: 'Bitta ip, uzunligi bir chaqirimga yaqin, qurt uni uch kunda oʻragan. Silkitsangiz, ustasi ichida shiqirlaydi.',
      },
    },
    person('reeler', 0.84, {
      name: { en: 'Oysha, who reels the silk', uz: 'pillakash Oysha' },
      lines: [
        {
          en: 'Hot water loosens the glue. Hot fingers loosen the tongue. Sit, if you like.',
          uz: 'Issiq suv yelimni yumshatadi, issiq qoʻl tilni. Xohlasangiz, oʻtiring.',
        },
        {
          en: 'Eight cocoons make one thread. Lose one and the cloth remembers it for ever.',
          uz: 'Sakkiz pilladan bitta ip chiqadi. Bittasi uzilsa, mato buni umrbod eslab qoladi.',
        },
        {
          en: 'Turn the reel for me. Slowly! You are not drawing water.',
          uz: 'Charxni aylantirib yuboring. Sekin! Quduqdan suv tortmayapsiz.',
        },
      ],
    }),
    {
      id: 'reel',
      kind: 'use',
      verb: 'turn',
      reach: 2.4,
      at: () => crank(world.reel),
      name: { en: 'the silk reel', uz: 'ipak charxi' },
      note: {
        en: 'Each turn winds three metres. A robe needs some three thousand cocoons, so the reel is never really finished.',
        uz: 'Har aylanishda uch metr ip oʻraladi. Bir toʻnga uch mingtacha pilla ketadi, shuning uchun charx tinmaydi.',
      },
      run: (_, tools) => turnReel(world.reel, tools),
    },
    {
      id: 'mulberry',
      kind: 'sit',
      verb: 'sit',
      at: { x: SEAT.x - 0.5, y: 0.45, z: SEAT.z + 1.3 },
      heading: -0.2,
      name: { en: 'the seat under the mulberry', uz: 'tut tagidagi supa' },
      note: {
        en: 'Its leaves feed the silkworms, its fruit feeds the children, and its shade feeds the gossip.',
        uz: 'Bargi ipak qurtini boqadi, mevasi bolalarni, soyasi esa gap-soʻzni.',
      },
    },
    wallUp,
    // the wall leans back, so its ladder is farther from the walk than a ladder at a house
    { ...wallDown, reach: 3 },
  ];
}

/** An arm is short: walks the last steps, so that the hand arrives where it should. */
async function stepUp({ x, z }, { foot, during }) {
  const { position } = foot.state,
    from = { x: position.x, z: position.z },
    far = Math.hypot(x - from.x, z - from.z),
    share = Math.max(0, 1 - ARM_LENGTH / far);
  await during(0.15 + share * 0.5, (k) => {
    const s = share * k * k * (3 - 2 * k);
    position.x = from.x + (x - from.x) * s;
    position.z = from.z + (z - from.z) * s;
  });
}

async function tasteApricot(at, tools) {
  const { hands, reach, sound, wait } = tools;
  await stepUp(at, tools);
  reach('right', at, { fingers: 'pinch', time: 0.4 });
  await wait(0.45);
  sound('chew', { at });
  hands.to('right', 'hang', 0.5);
  await wait(0.5);
}

/** Three strokes down the neck, along the lie of the hair. */
async function strokeNeck(at, heading, tools) {
  const { hands, during, sound, vector } = tools;
  await stepUp(at, tools);
  const ahead = { x: Math.sin(heading), z: Math.cos(heading) };
  for (const way of [0.16, -0.14, 0.16, -0.14, 0.16, -0.14]) {
    const back = way < 0,
      time = back ? 0.8 : 0.4;
    hands.reach('right', vector({ x: at.x + ahead.x * way, y: at.y + way * 0.3, z: at.z + ahead.z * way }), {
      fingers: 'soft',
      turn: [18, -20, 78],
      time,
    });
    if (back) sound('cloth', { at });
    await during(time, () => {});
  }
}

const ARM = { r: 0.17, out: 0.57 };
const crank = (wheel) =>
  new THREE.Vector3(
    wheel.position.x + Math.cos(wheel.rotation.z) * ARM.r,
    REEL.y + Math.sin(wheel.rotation.z) * ARM.r,
    wheel.position.z + ARM.out,
  );

async function turnReel(wheel, tools) {
  const { hands, during, sound, wait } = tools;
  await stepUp(crank(wheel), tools);
  const hand = { space: 'world', point: crank(wheel), contact: 'palm', turn: [10, -12, 20], fingers: 'pinch' },
    from = wheel.rotation.z,
    turns = 3;
  hands.to('right', hand, 0.5);
  await wait(0.5);
  let heard = 0;
  await during(5.2, (share) => {
    const k = share * share * (3 - 2 * share);
    wheel.rotation.z = from - k * turns * Math.PI * 2;
    hand.point.copy(crank(wheel));
    if (k * turns >= heard) {
      heard++;
      sound('creak', { at: hand.point });
    }
  });
}

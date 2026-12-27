import { AFLOAT } from '../world/landing/index.js';
import { nettingNeedle } from '../world/making/handheld.js';
import { faceOf } from './people.js';

const LIFT = 0.3;
/** Where somebody stands in the skiff, looking up the river, and where they step out again. */
const IN_BOAT = { x: AFLOAT.x, y: AFLOAT.y + AFLOAT.floor, z: AFLOAT.z, heading: -0.65 },
  ASHORE = { x: -167.4, z: -92.4, heading: 1.4 };
const FLOOR = { minX: AFLOAT.x - 0.55, maxX: AFLOAT.x + 0.55, minZ: AFLOAT.z - 0.75, maxZ: AFLOAT.z + 0.75, y: IN_BOAT.y };

/** Whether the visitor stands on the floor of the skiff, and not in the shallow water around it. */
function aboard({ onFoot, position: { x, y, z } }) {
  return !!onFoot && x >= FLOOR.minX && x <= FLOOR.maxX && z >= FLOOR.minZ && z <= FLOOR.maxZ && y > FLOOR.y - 0.1;
}

/** Both hands under the bale, up with it, and down again a little less wet. */
async function liftBale(trader, { during, hands, reach, sound, until, vector, wait }) {
  trader.begin();
  await until((t) => trader.rests || t > 8);
  const { position: p } = trader.object;
  const hold = (time) => {
    for (const [hand, side] of [
      ['left', -0.25],
      ['right', 0.25],
    ]) {
      reach(hand, vector({ x: p.x, y: p.y - 0.12, z: p.z + side }), { fingers: 'cradle', turn: [20, 0, 80], time });
    }
  };
  hold(0.5);
  await wait(0.6);
  sound('cloth', { at: p });
  sound('drip', { at: p });
  for (const way of [1, -1]) {
    await during(way > 0 ? 1.3 : 0.9, (k) => {
      trader.lift(LIFT * (way > 0 ? k * k * (3 - 2 * k) : 1 - k * k));
      hold(0.05);
    });
    await wait(0.35);
  }
  sound('splash', { at: p, level: 0.6 });
  hands.rest();
}

export function landingThings(ctx, { materials, trader }, lay) {
  const [x, z] = [-139.3, -97.9],
    needle = lay(nettingNeedle(materials), x, ctx.heightAt(x, z) + 0.215, z, [0, 0.8, 0]);
  return [
    {
      id: 'fisher',
      kind: 'talk',
      verb: 'talk',
      person: 'fisher',
      at: faceOf(ctx, 'fisher', { x: -140.6, y: 1.8, z: -98.2 }),
      reach: 2.6,
      name: { en: 'the fisher', uz: 'baliqchi' },
      lines: [
        {
          en: 'A pike the size of a boy went through here. I am sewing up his door.',
          uz: 'Bu yerdan boladek choʻrtan oʻtib ketdi. Eshigini tikyapman.',
        },
        {
          en: 'My father made this net, my wife made the other half, and I make the holes.',
          uz: 'Bu toʻrni otam toʻqigan, yarmini xotinim toʻqigan, teshiklarini esa men qilaman.',
        },
        {
          en: 'Eat with us if you are still here tonight. If the net holds, it will be fish.',
          uz: 'Kechgacha shu yerda boʻlsangiz, biz bilan ovqatlaning. Toʻr chidasa, baliq boʻladi.',
        },
      ],
    },
    {
      id: 'netting needle',
      kind: 'hold',
      verb: 'take',
      material: 'wood',
      at: needle.position,
      object: needle,
      showing: [1.2, 0.3, 0],
      name: { en: 'the netting needle', uz: 'toʻr toʻqish ignasi' },
      note: {
        en: 'Apricot wood, wound with twine. Every knot is pulled around the same finger, so every mesh lets the same small fish go.',
        uz: 'Oʻrik yogʻochidan, ip oʻralgan. Har tugun bitta barmoqda tortiladi, shuning uchun hamma koʻzdan bir xil mayda baliq qochadi.',
      },
    },
    {
      id: 'trader',
      kind: 'talk',
      verb: 'talk',
      person: 'trader',
      at: faceOf(ctx, 'trader', { x: -161.4, y: 1.8, z: -78.3 }),
      reach: 2.6,
      name: { en: 'the trader', uz: 'savdogar' },
      lines: [
        { en: 'Is it deep? They say it is not deep. Who are “they”?', uz: 'Chuqurmi? Chuqur emas, deyishadi. Kim ular, deydiganlar?' },
        {
          en: 'Forty bales from Tashkent, and one of them has already tried the water without me.',
          uz: 'Toshkentdan qirq toy yuk, bittasi mensiz suvga tushib ham koʻrdi.',
        },
        {
          en: 'I shall stand in the middle of the boat with my eyes shut. Tell me when it is Samarkand.',
          uz: 'Qayiqning oʻrtasida koʻzimni yumib turaman. Samarqandga yetganda ayting.',
        },
      ],
    },
    {
      id: 'cotton bale',
      kind: 'use',
      verb: 'lift',
      at: () => trader.object.position,
      reach: 2.4,
      name: { en: 'the cotton bale', uz: 'paxta toyi' },
      note: {
        en: 'Dry it weighs as much as a child, wet as much as a camel. It has settled on the river.',
        uz: 'Quruqligida boladek, hoʻlida tuyadek ogʻir. U daryoda qolishga qaror qilgan.',
      },
      run: (_, tools) => liftBale(trader, tools),
    },
    {
      id: 'skiff',
      kind: 'go',
      verb: 'board',
      at: { x: AFLOAT.x, y: 0.42, z: AFLOAT.z },
      reach: 2.6,
      when: () => !aboard(ctx.player),
      to: IN_BOAT,
      level: FLOOR,
      name: { en: 'the fishing boat', uz: 'baliqchilar qayigʻi' },
      note: {
        en: 'Four planks and a lot of tar. From down here the river is wider than the land.',
        uz: 'Toʻrtta taxta va koʻp qatron. Bu yerdan qaraganda daryo quruqlikdan kengroq.',
      },
    },
    {
      id: 'skiff out',
      kind: 'go',
      verb: 'alight',
      at: { x: AFLOAT.x + 0.9, y: 0.5, z: AFLOAT.z + 0.4 },
      reach: 2.6,
      when: () => aboard(ctx.player),
      to: { ...ASHORE, y: ctx.heightAt(ASHORE.x, ASHORE.z) },
      keep: false,
      name: { en: 'the boat', uz: 'qayiq' },
    },
  ];
}

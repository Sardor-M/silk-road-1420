import { CUT_REEDS } from '../world/landing/index.js';
import { SEAT } from '../world/landing/hide.js';
import { sickle } from '../world/making/handheld.js';
import { faceOf } from './people.js';

export function reedThings(ctx, { materials }, lay) {
  const { x, z, high } = CUT_REEDS,
    blade = lay(sickle(materials), x + 0.1, ctx.heightAt(x, z) + high, z - 0.1, [0, 0.7, 0.05]);
  const seat = { x: SEAT.x, y: ctx.heightAt(SEAT.x, SEAT.z) + SEAT.high, z: SEAT.z };
  return [
    {
      id: 'sickle',
      kind: 'hold',
      verb: 'take',
      material: 'metal',
      at: blade.position,
      object: blade,
      showing: [1.1, 0.4, 0],
      name: { en: 'the sickle', uz: 'oʻroq' },
      note: {
        en: 'Thin from years of whetstone. By noon it will have cut a roof, and by evening it will want sharpening again.',
        uz: 'Yillar davomida charxlanib yupqalashgan. Tushgacha bir tomga yetarli qamish oʻradi, kechqurun esa yana charx soʻraydi.',
      },
    },
    {
      id: 'reed cutter',
      kind: 'talk',
      verb: 'talk',
      person: 'cutter',
      at: faceOf(ctx, 'cutter', { x: 0.3, y: 2.3, z: -16.6 }),
      reach: 2.6,
      name: { en: 'the reed cutter', uz: 'qamish oʻruvchi' },
      lines: [
        {
          en: 'Peace to you. Mind the stubble, it goes through boots.',
          uz: 'Assalomu alaykum. Ehtiyot boʻling, soʻta etikni ham teshadi.',
        },
        {
          en: 'Walls, roofs, mats, fences: all of it grows here for nothing. Only my back sends a bill.',
          uz: 'Devor, tom, boʻyra, chetan: hammasi shu yerda tekinga oʻsadi. Faqat belim haq soʻraydi.',
        },
        {
          en: 'Further on, where the road bends, somebody has trodden a path into the reeds. I have seen nothing.',
          uz: 'Narida, yoʻl burilgan joyda kimdir qamish ichiga soʻqmoq ochgan. Men hech narsa koʻrmadim.',
        },
      ],
    },
    {
      id: 'hide',
      kind: 'sit',
      verb: 'sit',
      at: seat,
      heading: SEAT.heading,
      name: { en: 'the hunter’s log', uz: 'ovchining gʻoʻlasi' },
      note: {
        en: 'Somebody has waited here for ducks, long enough to polish the bark. The ducks know the place too.',
        uz: 'Kimdir bu yerda oʻrdak poylab, poʻstlogʻini silliqlab yuborgan. Bu joyni oʻrdaklar ham yaxshi biladi.',
      },
    },
  ];
}

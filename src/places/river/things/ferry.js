import { LAYOUT } from '../layout.js';
import { hull } from '../world/ferry/hold.js';
import { RAIL, ROPE } from '../world/ferry/fittings.js';
import { faceOf } from './people.js';

const { ferry: F } = LAYOUT,
  SETTLE = 0.6;
/** A point on the boat, wherever the boat is. */
const onBoard = (x, y, z) => () => ({ x: hull.x + x, y: hull.bob + y, z: F.z + z });
const RAIL_TOP = F.deck + RAIL.high + 0.03;
/** Where along the rail there is room to lean, clear of the animals and the sail. */
const LEAN = -3.7;

/** Keeps hands on things that move with the boat: grip(seconds to get there) is asked again every frame. */
async function holdOn(tools, grip, until) {
  grip(SETTLE);
  await tools.wait(SETTLE);
  const stop = tools.eachFrame(() => grip(0.02));
  await until();
  stop();
}

/** Forearms on the rail, for as long as you like. */
async function lean(tools) {
  // the left hand goes left, from whichever side of the rail you stand
  const side = Math.cos(tools.foot.state.yaw) < 0 ? -1 : 1,
    places = [
      ['left', side],
      ['right', -side],
    ];
  const spots = places.map(([hand, way]) => [hand, onBoard(LEAN + way * 0.2, RAIL_TOP, RAIL.z + 0.045)]);
  const grip = (time) => {
    for (const [hand, at] of spots) tools.reach(hand, at(), { fingers: 'rim', turn: [8, 0, 70], time });
  };
  tools.sound('creak', { at: spots[0][1]() });
  tools.pressed();
  await holdOn(tools, grip, () => tools.until((t) => t > 60 || tools.pressed() || tools.walking()));
}

/** Two pulls on the wet rope, hand over hand. */
async function haul(tools, at) {
  let pull = 0;
  const grip = (time) => {
    for (const [hand, off] of [
      ['left', 0.16],
      ['right', -0.16],
    ]) {
      const point = at();
      tools.reach(hand, { ...point, x: point.x + off + pull }, { fingers: 'grip', turn: [0, 60, 90], time });
    }
  };
  await holdOn(tools, grip, async () => {
    for (let i = 0; i < 2; i++) {
      tools.sound('rope', { at: at() });
      await tools.during(1.1, (k) => {
        pull = -0.32 * Math.sin(Math.PI * k);
      });
      await tools.wait(0.2);
    }
  });
}

/** Three strokes along the donkey's back. */
async function stroke(tools, at) {
  for (const way of [0.12, -0.14, 0.12, -0.14]) {
    const back = at(),
      stroking = way < 0;
    tools.reach('right', { ...back, x: back.x + way }, { fingers: 'soft', turn: [18, -20, 78], time: stroking ? 0.8 : 0.4 });
    if (stroking) tools.sound('cloth', { at: back });
    await tools.wait(stroking ? 0.85 : 0.42);
  }
}

export function ferryThings(ctx, { crossing, life }) {
  const rope = onBoard(0.9, ROPE.y, ROPE.z),
    back = () => ({ x: life.donkey.x, y: hull.bob + F.deck + 0.94, z: life.donkey.z + 0.06 });
  return [
    {
      id: 'ferry rail',
      kind: 'use',
      verb: 'lean',
      at: onBoard(LEAN, RAIL_TOP, RAIL.z + 0.05),
      name: { en: 'the ferry’s rail', uz: 'sol panjarasi' },
      note: {
        en: 'Worn smooth by everybody who has ever waited to be on the other side.',
        uz: 'Narigi qirgʻoqqa oshiqqan har bir odamning qoʻlidan silliqlanib ketgan.',
      },
      run: (_, tools) => lean(tools),
    },
    {
      id: 'ferry rope',
      kind: 'use',
      verb: 'touch',
      at: rope,
      name: { en: 'the ferry rope', uz: 'kechuv arqoni' },
      note: {
        en: 'Wet, cold and as thick as a wrist. The river pulls one way and three men the other, and so far it is a draw.',
        uz: 'Hoʻl, sovuq va bilakdek yoʻgʻon. Bir tomonga daryo tortadi, ikkinchi tomonga uch kishi. Hozircha durang.',
      },
      run: (_, tools) => haul(tools, rope),
    },
    {
      id: 'donkey',
      kind: 'use',
      verb: 'stroke',
      at: back,
      name: { en: 'the donkey', uz: 'eshak' },
      note: {
        en: 'It has crossed more often than the ferryman and still counts the planks with its ears.',
        uz: 'Daryodan solchidan ham koʻp oʻtgan, lekin hali ham taxtalarni quloqlari bilan sanaydi.',
      },
      run: (_, tools) => stroke(tools, back),
    },
    {
      id: 'ferryman',
      kind: 'talk',
      verb: 'talk',
      person: 'ferryman',
      reach: 2.6,
      at: faceOf(ctx, 'ferryman', { x: F.north + 4.72, y: F.deck + 1.6, z: F.z + 1.99 }),
      name: { en: 'the ferryman', uz: 'solchi' },
      lines: [
        {
          en: 'Camels to the middle, donkeys to the rail, opinions to yourself.',
          uz: 'Tuyalar oʻrtaga, eshaklar panjaraga, maslahatlar ichingizda qolsin.',
        },
        {
          en: 'My grandfather pulled this rope for the great Emir’s army. They paid, too, after the third time he asked.',
          uz: 'Bobom shu arqonni buyuk Amir qoʻshini uchun tortgan. Haqini ham berishgan, uchinchi marta soʻraganidan keyin.',
        },
        {
          en: 'Stay on the planks and we go. The river will do the talking.',
          uz: 'Taxtadan tushmang, joʻnaymiz. Qolganini daryo aytib beradi.',
        },
      ],
      run() {
        crossing.ask();
      },
    },
  ];
}

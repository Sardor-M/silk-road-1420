import * as THREE from 'three/webgpu';
import { CONTRAST, DYE, FACES, GREY, HAIR, MODEST, PALE, PATTERN, RICH, SKIN } from './palette.js';

const OLD = new Set(['elder', 'elder_turkic', 'woman_old']);

/** Felt, fur and skullcaps of the steppe and the oases before turbans, which belong to scholars most of all. */
const HATS = {
  merchant: ['felt_hat', 'turban_small', 'fur_hat', 'skullcap', 'felt_cone', 'turban'],
  chapan: ['fur_hat', 'felt_hat', 'skullcap', 'turban_small', 'felt_cone', 'fur_hat', 'skullcap'],
  traveller: ['turban_small', 'fur_hat'],
  scholar: ['turban_scholar', 'turban_scholar', 'turban_scholar', 'turban'],
  worker: ['skullcap', 'felt_cone', 'skullcap', 'turban_small'],
  guard: ['helmet'],
  woman: ['veil_short', 'veil_short', 'veil_long'],
  dervish: ['dervish_hat', 'dervish_hat', 'turban_small'],
  child: ['skullcap'],
  seated: ['turban_small', 'skullcap', 'turban', 'felt_cone', 'fur_hat', 'felt_hat'],
};
const BEARDS = {
  persian: ['short', 'full', 'full', 'short', null],
  tajik: ['short', 'trim', 'full', 'moustache', null],
  turkic: ['chin_tuft', 'moustache', 'chin_tuft', null],
  steppe: ['chin_tuft', 'moustache', 'wisp'],
  elder: ['long', 'elder_short', 'long'],
  elder_turkic: ['chin_tuft', 'wisp', 'elder_short'],
  indian: ['pointed', 'trim', 'pointed'],
  chinese: ['wisp', null, 'wisp'],
};

const MEN = ['persian', 'tajik', 'turkic', 'persian', 'indian', 'steppe', 'elder', 'chinese', 'tajik', 'turkic', 'elder_turkic'];
const KIN = {
  woman: ['woman', 'woman_persian', 'woman_turkic', 'woman', 'woman_persian', 'woman_turkic', 'woman_old'],
  child: ['child', 'child', 'girl'],
  scholar: ['elder', 'persian', 'elder', 'indian', 'tajik', 'elder_turkic'],
  dervish: ['elder', 'indian', 'elder_turkic', 'turkic'],
  guard: ['turkic', 'steppe', 'persian', 'steppe'],
  worker: ['persian', 'turkic', 'indian', 'tajik', 'steppe'],
};

const WEALTH = {
  merchant: [0.35, 1],
  chapan: [0.1, 0.8],
  traveller: [0.3, 0.6],
  scholar: [0.45, 0.45],
  worker: [0.05, 0.05],
  guard: [0.6, 0.6],
  woman: [0.2, 1],
  dervish: [0, 0],
  child: [0.1, 0.7],
  seated: [0.2, 0.9],
};
const ROBE_DYES = {
  scholar: ['cream', 'grey', 'indigo', 'umber', 'olive', 'teal', 'undyed', 'walnut'],
  dervish: ['undyed', 'grey', 'walnut', 'sand'],
};
const ROBE_PATTERNS = {
  merchant: ['stripes', 'plain', 'pinstripe', 'sprigs', 'ikat'],
  chapan: ['channels', 'quilt', 'stripes', 'channels', 'stripes'],
  traveller: ['plain', 'pinstripe'],
  scholar: ['plain'],
  worker: ['plain', 'plain', 'pinstripe'],
  guard: ['lamellar'],
  woman: ['plain', 'pinstripe', 'sprigs', 'ikat', 'stars'],
  dervish: ['patches'],
  child: ['stripes', 'quilt', 'plain', 'discs', 'sprigs'],
  seated: ['stripes', 'plain', 'stars', 'channels', 'lotus', 'ikat'],
};
const RICH_PATTERNS = { merchant: ['lotus', 'stars', 'stripes', 'ikat', 'plain'], woman: ['lotus', 'ikat', 'sprigs', 'plain'] };
const SCARVES = {
  woman: ['white', 'cream', 'white', 'indigo', 'rose', 'turquoise', 'saffron', 'sage'],
  scholar: ['white', 'white', 'cream', 'green'],
  dervish: ['green', 'undyed', 'white'],
  others: ['white', 'cream', 'white', 'undyed', 'indigo', 'madder', 'saffron', 'azure', 'green', 'brick'],
};
const PRINTS = new Set(['sprigs', 'discs', 'stars', 'ikat']);
const IRIS = [0x2a1a10, 0x3a2414, 0x241810, 0x4a3520];
const PELTS = [
  [0x3a2417, 0x7a5434],
  [0x1c1613, 0x4a3b30],
  [0x8a5a30, 0xc08a52],
  [0x9a9084, 0xd8d0c2],
];

const c = new THREE.Color();
const rgb = (hex, lift = 1) => c.set(hex).multiplyScalar(lift).toArray();

/** Colours, pattern and finish per material, in the layout that body.look() reads. */
function createLook(r) {
  const look = {};
  const set = (slot, a, b, accent, pattern, rough = 9, metal = 0) => {
    const [layer, repeat, deep] = PATTERN[pattern],
      tile = PRINTS.has(pattern) ? repeat * r.range(0.75, 1.2) : repeat;
    look[slot] = [...a, layer, ...b, tile, ...accent, metal * 20 + Math.min(19, rough) + Math.min(0.99, deep)];
  };
  return {
    look,
    set,
    paint: (slot, a, b, pattern, rough, metal) => set(slot, rgb(a), rgb(b), rgb(b), pattern, rough, metal),
    // no two dye baths are alike
    cloth: (slot, name, other, pattern, rough = 9, accent = 'gold') => {
      set(slot, rgb(DYE[name], r.range(0.82, 1.12)), rgb(DYE[other], r.range(0.82, 1.12)), rgb(DYE[accent]), pattern, rough);
    },
  };
}

function colourBody({ look, set, paint }, { face, woman, child, old }, r) {
  const skin = rgb(r.pick(SKIN[face]), r.range(0.88, 1.08)),
    hair = rgb(r.pick(old ? GREY : HAIR));
  set('skin', skin, skin, skin, 'felt', 6);
  look.skin[11] = 6.03;
  set('face', skin, hair, [0, 0, 0], 'plain', 6);
  look.face[8] = FACES.indexOf(face);
  look.face[9] = woman ? 0.85 : child ? 0.7 : 0.6; // how red the lips and cheeks are
  set(
    'hair',
    hair,
    hair.map((x) => x * 1.9 + 0.004),
    hair,
    'hair',
    7,
  );
  paint('eye', r.pick(IRIS), 0, 'plain', 2);
  paint('teeth', 0xc9b898, 0, 'plain', 3);
}

function colourArmour({ set, cloth, paint }, { second, third }, r) {
  const steel = r.chance(0.6),
    lacquer = r.pick(['wine', 'soot', 'indigo']);
  const lacing = rgb(DYE[r.pick(['madder', 'indigo', 'ochre'])]);
  set('robe', rgb(steel ? 0x8d8a84 : DYE[lacquer]), rgb(0x1a1512), lacing, 'lamellar', 4, steel ? 1 : 0);
  cloth('under', second === 'cream' ? 'madder' : second, third, 'plain');
  cloth('trim', 'umber', 'ochre', 'braid', 7);
  set('prop', rgb(DYE.wine), rgb(DYE.ochre), rgb(DYE.gold), 'lotus', 6);
  set('prop2', rgb(0xb8a486), rgb(0x3a2a20), rgb(DYE.madder), 'fur', 8);
  paint('metal', 0x8f8c86, 0x4a4744, 'plain', 4, 1);
}

function colourRobe({ cloth }, { outfit, wealth, silk, pattern, main, second, third, pale }, r) {
  const quilted = pattern === 'channels' || pattern === 'quilt',
    dervish = outfit === 'dervish';
  const plainly = outfit === 'scholar' || outfit === 'worker';
  const other = dervish ? r.pick(['walnut', 'brick', 'indigo']) : quilted ? r.pick([main, second]) : second;
  cloth('robe', main, other, pattern, silk ? 6 : 9, dervish ? 'ochre' : silk ? 'gold' : third);
  const underPattern = dervish ? 'felt' : r.pick(['plain', 'pinstripe', 'plain', wealth > 0.6 ? 'discs' : 'plain']);
  cloth('under', plainly ? pale : r.pick([pale, second, third]), r.pick([main, third]), underPattern);
  cloth('trim', wealth > 0.55 ? r.pick([second, 'gold', third]) : second, main, wealth > 0.4 ? 'braid' : 'plain', 7);
}

function colourRest({ look, set, cloth, paint }, { outfit, woman, hat, wealth, silk, second, third, pale }, r) {
  const dervish = outfit === 'dervish',
    scholar = outfit === 'scholar',
    rich = wealth > 0.7;
  if (hat === 'helmet') {
    set('trim', rgb(0x6b6964), rgb(0x24211f), rgb(0x8a8782), 'wicker', 5, 1);
    look.trim[7] = 0.035;
  }
  cloth('lining', r.pick([second, third, 'madder']), third, r.pick(['plain', 'pinstripe']));
  const belt = r.pick(scholar ? ['white', 'green', 'umber'] : [second, third, 'saffron', 'turquoise', 'madder']);
  cloth('sash', belt, pale, r.pick(['plain', 'pinstripe', 'stripes']), silk ? 6 : 9);
  const legs = r.pick(outfit === 'worker' || dervish ? [...PALE, 'indigo', 'grey'] : [pale, 'umber', 'indigo', 'wine', 'grey']);
  cloth('trousers', legs, pale, r.pick(['plain', 'plain', 'pinstripe']));
  cloth('boots', r.pick(['umber', 'walnut', 'soot', 'wine', ...(rich ? ['green', 'ochre'] : ['walnut', 'umber'])]), 'soot', 'felt', 6);
  // seen from behind all day: leather that nobody takes for bare feet
  if (outfit === 'traveller') cloth('boots', 'soot', 'umber', 'felt', 5);
  const scarf = r.pick(SCARVES[outfit] ?? SCARVES.others);
  const scarfPattern = r.pick(woman ? ['plain', 'plain', 'sprigs', 'discs', 'plain'] : ['plain', 'plain', 'pinstripe']);
  cloth('head_cloth', scarf, r.pick([scarf, scarf, second]), scarfPattern);
  const capDye = r.pick(dervish ? ['sand', 'walnut', 'undyed'] : [second, 'madder', 'indigo', 'green', 'ochre', 'wine']);
  const felted = hat.startsWith('felt') || dervish;
  const capPattern = felted ? 'felt' : r.pick(hat === 'skullcap' ? ['stars', 'quilt', 'pinstripe'] : ['plain', 'quilt']);
  cloth('cap', capDye, pale, capPattern);
  paint('fur', ...r.pick(PELTS), 'fur', 9);
}

const PROPS = {
  carpet: ({ set }) => set('prop', rgb(DYE.madder), rgb(DYE.night), rgb(DYE.cream), 'carpet', 10),
  jar: ({ paint }, r) => paint('prop', r.pick([0xa9683f, 0xb98a5c, 0x94583a]), 0x5e3a26, 'plain', 3),
  sack: ({ paint }) => paint('prop', 0xa9906a, 0x7a6240, 'felt', 10),
  basket: ({ paint }) => {
    paint('prop', 0xa8875a, 0x5a4026, 'wicker', 9);
    paint('prop2', 0xc08a48, 0x8a5526, 'felt', 8); // bread
  },
  book: ({ set }, r) => set('prop', rgb(DYE[r.pick(['wine', 'green', 'walnut'])]), rgb(DYE.umber), rgb(DYE.gold), 'lotus', 6),
  brick: ({ paint }) => paint('prop2', 0xb08a5c, 0x8a6640, 'felt', 10),
  bowl: ({ paint }, r) => paint('prop', r.pick([0xd9d2c0, 0x9fb8b4]), 0x2b5d78, 'sprigs', 3),
  pouring: (tools, r) => {
    PROPS.bowl(tools, r);
    tools.paint('metal', 0xb08a4a, 0x5a4424, 'plain', 3, 1);
  },
  lute: ({ paint }) => paint('prop2', 0xd8c7a0, 0x8a6640, 'plain', 6),
  rein: ({ paint }) => paint('prop', 0x8a7350, 0x4a3826, 'hair', 10),
  bale: ({ paint }) => {
    paint('prop', 0xa9906a, 0x7a6240, 'plain', 10);
    paint('prop2', 0x6a5234, 0x3a2c1c, 'hair', 10);
  },
  broom: ({ paint }) => {
    paint('prop', DYE.madder, DYE.umber, 'plain', 9);
    paint('prop2', 0xb8935a, 0x7a5a30, 'hair', 9);
  },
  trough: ({ paint }) => paint('prop2', 0xdccba6, 0xc8b48c, 'felt', 8),
  cloth_bolts: ({ set }, r) => {
    set('prop', rgb(DYE[r.pick(RICH)]), rgb(DYE.cream), rgb(DYE.gold), 'lotus', 6);
    set('prop2', rgb(DYE[r.pick(RICH)]), rgb(DYE.cream), rgb(DYE.gold), 'stripes', 7);
  },
};

/** Decides who somebody is: parts to wear and a colour and pattern for every material. `want` fixes any of it. */
export function dress(outfit, r, want = {}) {
  const woman = outfit === 'woman',
    child = outfit === 'child',
    props = want.props ?? [];
  const face = want.face ?? r.pick(KIN[outfit] ?? MEN);
  const old = OLD.has(face) || (!woman && !child && r.chance(0.12));
  const hat = want.hat ?? (face === 'girl' ? 'veil_child' : r.pick(HATS[outfit]));
  const beard = want.beard !== undefined ? want.beard : r.pick(BEARDS[face] ?? [null]);
  const wealth = want.wealth ?? r.range(...WEALTH[outfit]);

  const main = r.pick(ROBE_DYES[outfit] ?? (r.chance(wealth) ? RICH : MODEST));
  const second = r.pick(CONTRAST[main]),
    third = r.pick(CONTRAST[second] ?? PALE),
    pale = r.pick(PALE);
  const pattern = r.pick((wealth > 0.65 && RICH_PATTERNS[outfit]) || ROBE_PATTERNS[outfit]);
  const silk = wealth > 0.65 && ['lotus', 'stars', 'ikat', 'sprigs', 'stripes', 'plain'].includes(pattern);
  const who = { outfit, face, woman, child, old, hat, wealth, silk, pattern, main, second, third, pale };

  const tools = createLook(r);
  colourBody(tools, who, r);
  tools.paint('prop', 0xa8875a, 0x5a4026, 'plain', 9);
  tools.paint('prop2', 0xc08a48, 0x8a5526, 'felt', 8);
  tools.paint('metal', 0x8f8c86, 0x4a4744, 'plain', 4, 1);
  tools.paint('wood', 0x6d4a2c, 0x3a2415, 'wood', 7);
  if (outfit === 'guard') colourArmour(tools, who, r);
  else colourRobe(tools, who, r);
  colourRest(tools, who, r);
  for (const prop of props) PROPS[prop]?.(tools, r);

  const height = child ? r.range(0.6, 0.76) : r.range(...(woman ? [0.89, 0.97] : [0.95, 1.06])) * (old ? 0.98 : 1);
  const width = height * (child ? 1.06 : r.range(...(woman ? [0.9, 1.0] : [0.94, 1.12])));
  return {
    outfit,
    face,
    woman,
    child,
    look: tools.look,
    height,
    width,
    head: child ? 1.3 : r.range(0.98, 1.05) * (woman ? 1.03 : 1.02),
    parts: [`body.${outfit}`, `head.${face}`, `hat.${hat}`, ...(beard ? [`beard.${beard}`] : []), ...props.map((name) => `prop.${name}`)],
  };
}

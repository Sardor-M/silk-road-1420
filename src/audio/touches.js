const MATERIALS = ['pottery', 'metal', 'cloth', 'paper', 'water', 'wood', 'grain', 'strings'];
/** What an English name says about the stuff a thing is made of, where the thing does not say so itself. */
const GUESSES = [
  ['paper', /book|page|letter|scroll|paper|almanac|manuscript|euclid|map\b/],
  ['strings', /lute|string|harp/],
  ['metal', /astrolabe|copper|brass|iron|bell|coin|silver|gold|knife|sword|helmet|ewer|tray|key|scale|lock|horseshoe/],
  ['grain', /grain|seed|spice|saffron|rice|barley|wheat|salt|raisin|almond|nut|cumin|pepper/],
  ['pottery', /bowl|jar|jug|pot|cup|tile|dish|plate|clay|brick/],
  ['water', /water|river|spring|well\b|pool/],
  ['cloth', /silk|cloth|carpet|rug|wool|robe|shawl|blanket|turban|felt|sack|cat|camel|goat|sheep|dog|slipper|boot/],
];
/** How loud each sound is at the hand. What a scene asks for multiplies it. */
const LEVELS = {
  pottery: 0.34,
  metal: 0.26,
  cloth: 0.2,
  paper: 0.26,
  water: 0.3,
  wood: 0.28,
  grain: 0.3,
  strings: 0.36,
  pour: 0.3,
  drink: 0.2,
  chew: 0.18,
  scratch: 0.18,
  knock: 0.34,
  page: 0.26,
  whistle: 0.2,
  coins: 0.24,
  clink: 0.26,
  hammer: 0.36,
  loom: 0.3,
  saw: 0.26,
  chop: 0.36,
  sweep: 0.2,
  knead: 0.26,
  drip: 0.24,
  splash: 0.28,
  oar: 0.28,
  rope: 0.22,
  creak: 0.18,
  door: 0.32,
  smallbell: 0.16,
  bell: 0.18,
  pigeon: 0.24,
  sparrow: 0.13,
  lark: 0.1,
  swallow: 0.12,
  wings: 0.26,
  dog: 0.18,
  cluck: 0.2,
  crow: 0.2,
  bleat: 0.22,
  snort: 0.24,
  hoof: 0.28,
  camelBreath: 0.2,
  drumLow: 0.34,
  drumRim: 0.24,
  rush: 0.3,
  flock: 0.36,
  snap: 0.22,
};
/** What is heard across a street or a valley, and not only at the hand. */
const CARRIES = new Set([
  'hammer',
  'chop',
  'door',
  'bell',
  'smallbell',
  'wings',
  'dog',
  'bleat',
  'crow',
  'snort',
  'hoof',
  'splash',
  'drumLow',
  'drumRim',
  'whistle',
  'pigeon',
  'swallow',
  'sparrow',
  'lark',
  'loom',
  'saw',
  'rush',
  'flock',
  'snap',
]);
const LOUDEST = 2.5; // times the usual loudness
const levelOf = (name) => LEVELS[name] ?? 0.25;

function materialOf(thing) {
  const { material, name } = thing ?? {};
  if (MATERIALS.includes(material)) return material;
  const words = (name?.en ?? '').toLowerCase();
  return GUESSES.find(([, says]) => says.test(words))?.[0] ?? 'wood';
}

/** Sounds of hands: whatever is picked up, put down, stroked or struck, at the place where it happens. */
export function createTouches(mixer) {
  const range = (a, b) => a + Math.random() * (b - a);
  function sound(t, name, { at, level = 1, rate = 1, near = CARRIES.has(name) ? 4 : 1.4, rolloff = 1.4, echo = 0.12 }) {
    const place = at && { at, near, rolloff, exact: true };
    mixer.play(name, t, { ...place, level: levelOf(name) * Math.min(level, LOUDEST), rate: rate * range(0.96, 1.04), echo });
  }
  return {
    sound,
    /** thing: what lies at that point, if anything does. */
    play(t, { name, at, level = 1, rate }, thing) {
      if (name !== 'take' && name !== 'put') {
        sound(t, name, { at, level, rate });
        return;
      }
      const stuff = materialOf(thing);
      if (name === 'take') {
        sound(t, 'cloth', { at, level: 0.35, rate: 1.25 });
        sound(t + 0.05, stuff, { at, level: 0.55 * level, rate: 1.05 });
      } else {
        sound(t, stuff, { at, level: 0.9 * level, rate: 0.95 });
        // it stands on something
        if (stuff !== 'cloth' && stuff !== 'paper') sound(t + 0.012, 'wood', { at, level: 0.35, rate: 0.8 });
      }
    },
  };
}

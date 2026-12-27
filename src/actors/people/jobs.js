const SELLING = {
  default: ['sell', 'sell', 'stand_clasped', 'talk'],
  spice: ['weigh', 'weigh', 'sell'],
  fruit: ['weigh', 'sell'],
  melon: ['sell', 'weigh', 'talk'],
  silk: ['sell', 'talk_both'],
};
const TALKING = ['talk', 'talk_both', 'listen', 'listen'];

/** Things in hand that belong to a movement, and who usually makes it. */
const HELD = {
  weigh: ['balance'],
  sit_read: ['book'],
  hammer: ['mallet', 'brick'],
  guard: ['spear'],
  lean_staff: ['staff'],
  walk_staff: ['staff'],
  walk_shoulder: ['sack'],
  walk_head: ['jar'],
  walk_hold: ['cloth_bolts'],
  offer: ['bowl'],
  pour: ['pouring'],
  sit_lute: ['lute'],
  walk_lead: ['rein'],
  heave: ['bale'],
  sweep: ['broom'],
  sit_knead: ['trough'],
};
const DONE_BY = {
  offer: 'merchant',
  pour: 'woman',
  walk_lead: 'chapan',
  heave: 'worker',
  sweep: 'worker',
  hammer: 'worker',
  lay: 'worker',
  walk_shoulder: 'worker',
  guard: 'guard',
  story: 'dervish',
  run: 'child',
};
export const propsFor = (clip) => HELD[clip] ?? [];
export const outfitFor = (clip) => (clip.startsWith('sit') ? 'seated' : DONE_BY[clip]);

/** Movements a person changes between when nothing else asks for them. */
const AT_EASE = ['stand', 'stand_clasped', 'stand_behind'],
  IN_TALK = ['talk', 'talk_both', 'listen'];
const IDLES = {
  stand: AT_EASE,
  stand_clasped: AT_EASE,
  stand_behind: AT_EASE,
  talk: IN_TALK,
  talk_both: IN_TALK,
  listen: IN_TALK,
  buy: ['buy', 'listen', 'stand_clasped'],
  sell: ['sell', 'stand_clasped', 'talk'],
};
export const idlesOf = (clip) => IDLES[clip];

const BUYERS = ['merchant', 'chapan', 'woman', 'woman', 'scholar', 'merchant', 'child', 'worker'];
const SELLERS = ['merchant', 'merchant', 'merchant', 'chapan', 'woman', 'scholar'];
const NEIGHBOURS = ['merchant', 'chapan', 'scholar', 'merchant', 'chapan', 'worker'];

const KINDS = {
  seller: (spot, r) => ({ outfit: r.pick(SELLERS), clip: r.pick(SELLING[spot.trade] ?? SELLING.default), fixed: true }),
  buyer: (spot, r) => ({ outfit: r.pick(BUYERS), clip: r.pick(['buy', 'buy', 'listen', 'talk']) }),
  talk: (spot, r, group) => ({
    outfit: group.women ? 'woman' : r.pick(NEIGHBOURS),
    clip: r.pick(group.next === 0 ? ['talk', 'talk_both'] : TALKING),
  }),
  sit: (spot, r) => ({
    outfit: 'seated',
    fixed: true,
    clip: r.pick(spot.trade ? ['sit_sell', 'sit_sell', 'sit'] : ['sit', 'sit', 'sit_sell', 'sit_read']),
  }),
  worker: (spot, r) => {
    if (spot.pose === 'carry') return { outfit: 'worker', clip: 'walk_shoulder', pacing: 7 };
    const lays = spot.pose === 'mix' || spot.pose === 'haul';
    return { outfit: 'worker', clip: spot.pose === 'hammer' ? 'hammer' : lays ? 'lay' : r.pick(['hammer', 'lay', 'hammer']), fixed: true };
  },
  guard: () => ({ outfit: 'guard', clip: 'guard', fixed: true }),
  scholar: (spot, r) => ({ outfit: 'scholar', clip: r.pick(['talk', 'listen', 'stand_clasped', 'stand_behind']) }),
};
const PASSER_BY = (spot, r) => ({ outfit: r.pick(['merchant', 'chapan', 'woman', 'dervish']), clip: r.pick(AT_EASE) });

/** What somebody does at a spot: outfit, movement, things in hand, and whether they can step aside. The spot's own wishes win. */
export function jobFor(spot, r, group) {
  const usual = (KINDS[spot.kind] ?? PASSER_BY)(spot, r, group),
    job = { ...usual };
  if (spot.outfit) Object.assign(job, { outfit: spot.outfit, clip: spot.clip ?? 'stand' });
  else if (spot.clip) Object.assign(job, { clip: spot.clip, outfit: outfitFor(spot.clip) ?? usual.outfit });
  if (spot.face) job.face = spot.face;
  return { ...job, props: spot.props ?? propsFor(job.clip) };
}

/** Walkers: who they are, how they walk, what they carry, and who walks along. */
export const WALKERS = [
  { outfit: 'merchant', clip: 'walk' },
  { outfit: 'woman', clip: 'walk_folded', child: true },
  { outfit: 'chapan', clip: 'walk' },
  { outfit: 'worker', clip: 'walk_shoulder', props: ['carpet'] },
  { outfit: 'scholar', clip: 'walk_folded', friend: 'walk_behind' },
  { outfit: 'woman', clip: 'walk_head', props: ['jar'] },
  { outfit: 'merchant', clip: 'walk_behind' },
  { outfit: 'worker', clip: 'walk_head', props: ['basket'], hat: 'turban_small' },
  { outfit: 'dervish', clip: 'walk_staff', props: ['staff'] },
  { outfit: 'chapan', clip: 'walk_folded', friend: 'walk' },
  { outfit: 'woman', clip: 'walk_folded', friend: 'walk_folded' },
  { outfit: 'merchant', clip: 'walk_hold', props: ['cloth_bolts'] },
  { outfit: 'child', clip: 'walk', friend: 'walk' },
  { outfit: 'merchant', clip: 'walk', friend: 'walk_behind' },
  { outfit: 'worker', clip: 'walk_shoulder', props: ['sack'] },
  { outfit: 'chapan', clip: 'walk_staff', props: ['staff'], face: 'elder' },
  { outfit: 'guard', clip: 'walk', friend: 'walk' },
  { outfit: 'woman', clip: 'walk_hold', props: ['cloth_bolts'] },
];

const man = (hat, face, clip = 'stand_clasped') => ({ outfit: 'chapan', want: { hat, face }, clip });
const child = (face = 'child') => ({ outfit: 'child', want: { face }, clip: 'stand' });
const woman = (face = 'woman', hat = 'veil_short') => ({ outfit: 'woman', want: { face, hat }, clip: 'stand_clasped' });

/** The ground a game needs, as circles [left, ahead, radius]: passers-by go round them. */
export const GROUNDS = {
  archery: [0, 4, 8, 12, 16, 20].map((z) => [0, z, 2.6]),
  stones: [[0, 0.3, 1.9]],
  cap: [[0, 0, 4.4]],
  rope: [0, 3.5, 7, 10.5, 14].map((z) => [0, z, 2]),
  rams: [[0, 0, 5.2]],
  roosters: [[0, 0, 3]],
};

/** Who stands around a traditional game, in the order in which the game seats them. */
export const CROWDS = {
  archery: [man('fur_hat', 'turkic'), child(), { outfit: 'merchant', want: { hat: 'turban_small' }, clip: 'stand_behind' }],
  stones: [child('girl'), child()],
  // three pairs: the one who carries, and the one on the shoulders
  cap: ['tajik', 'turkic', 'persian'].flatMap((face, i) => [
    { outfit: 'worker', want: { hat: 'felt_cone', face }, clip: 'stand' },
    { outfit: 'child', want: { face: 'child', hat: 'skullcap', wealth: 0.3 + i * 0.3 }, clip: 'stand' },
  ]),
  rope: [
    { outfit: 'merchant', want: { hat: 'turban' }, clip: 'stand_clasped' },
    woman(),
    { outfit: 'chapan', want: {}, clip: 'stand' },
    { outfit: 'scholar', want: { beard: 'full' }, clip: 'stand_behind' },
    child('girl'),
    child(),
  ],
  rams: [
    man('felt_hat', 'steppe'),
    child(),
    man('skullcap', 'elder', 'lean_staff'),
    { outfit: 'merchant', want: { hat: 'turban_small', face: 'persian' }, clip: 'stand_behind' },
    woman('woman_turkic'),
    man('fur_hat', 'turkic', 'stand'),
  ],
  roosters: [
    man('skullcap', 'tajik'),
    { outfit: 'worker', want: { hat: 'turban_small', face: 'turkic' }, clip: 'stand_behind' },
    child(),
    man('felt_hat', 'elder_turkic'),
    child('girl'),
  ],
};

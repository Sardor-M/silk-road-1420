import { dice } from './dice.js';
import { outfitFor, propsFor } from './jobs.js';
import { dress } from './looks.js';

const OUTFITS = {
  merchant: 'stand',
  chapan: 'stand_clasped',
  scholar: 'talk',
  worker: 'hammer',
  guard: 'guard',
  woman: 'stand_clasped',
  dervish: 'lean_staff',
  child: 'stand',
  seated: 'sit_read',
};
const FACES = [
  'persian:short',
  'tajik:full',
  'turkic:chin_tuft',
  'steppe:moustache',
  'elder:long',
  'elder_turkic:wisp',
  'indian:pointed',
  'chinese:',
  'woman:',
  'woman_turkic:',
  'woman_old:',
  'child:',
  'girl:',
  'woman_persian:',
];
const wearing = (face) => (face.startsWith('woman') ? 'woman' : face === 'child' || face === 'girl' ? 'child' : 'merchant');

/**
 * Line-ups for looking at the models while developing, along x at z = 0:
 *   ?people=outfits            one of each outfit
 *   ?people=faces              all faces; ?people=faces:elder,woman for some
 *   ?people=clip:walk,talk     one person per movement
 *   ?people=strip:walk         one movement as eight stills, left to right
 * Add &face=90 to turn everybody (degrees), &outfit=, &hat=, &gap=, &phase=, &seed=.
 */
export function stage(people, library, query = new URLSearchParams(location.search)) {
  const [what, names = ''] = people.split(':'),
    asked = names.split(',').filter(Boolean);
  const turn = (Number(query.get('face') || 0) * Math.PI) / 180,
    r = dice(Number(query.get('seed') || 3));
  const still = what === 'strip';
  const moving = (clip) => ({ outfit: outfitFor(clip) ?? query.get('outfit') ?? 'merchant', clip, props: propsFor(clip) });
  const facing = (entry) => {
    const [face, beard] = entry.split(':');
    return { outfit: wearing(face), face, beard: beard || null, clip: 'stand_clasped' };
  };
  const jobs = {
    outfits: () => Object.entries(OUTFITS).map(([outfit, clip]) => ({ ...moving(clip), outfit })),
    faces: () => FACES.filter((f) => !asked.length || asked.includes(f.split(':')[0])).map(facing),
    clip: () => asked.map(moving),
    strip: () => Array(8).fill(asked[0]).map(moving),
  }[what]();
  const gap = Number(query.get('gap') || 1.05),
    hat = query.get('hat');
  return jobs.map((job, i) => {
    const x = (i - (jobs.length - 1) / 2) * gap,
      clip = library.clips[job.clip];
    return {
      ...dress(job.outfit, still ? dice(5) : r, hat ? { ...job, hat } : job),
      id: i,
      seed: r(),
      clipFirst: job.clip,
      props: job.props ?? [],
      tempo: still ? 0 : 1,
      phase: still ? i / 8 : Number(query.get('phase') ?? r()),
      treadmill: still ? 0 : clip.stride / clip.seconds,
      fixed: true,
      pacing: 0,
      x,
      z: 0,
      y: 0,
      lift: 0,
      heading: turn,
      home: { x, z: 0, heading: turn },
    };
  });
}

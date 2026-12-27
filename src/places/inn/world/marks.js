import { COURT, GATE, HEIGHT, INN, RAMP } from '../layout.js';
import { BAYS, KITCHEN, OVEN, STAIRS } from './plan.js';
import { FORECOURT, HALT, MERCHANTS, TENTS } from './camps.js';

const OUT = 0.012,
  { PI } = Math;

/** Years of lamps, hands and carts on brick and plaster. */
export function makeMarks(random) {
  const marks = [],
    near = (v, by) => v + random.range(-by, by);
  const put = (kind, x, y, z, face, more) => marks.push({ kind, x, y, z, face, ...more });

  for (const s of [-1, 1]) {
    const face = s < 0 ? PI / 2 : -PI / 2,
      x = s * (GATE.passage - OUT);
    for (const z of [-182.2, -184.6, -187.4]) put('scrape', x, near(0.95, 0.15), near(z, 0.4), face, { turn: near(0, 0.1) });
    put('hand', x, 1.45, -183.5, face, { turn: 0.2 });
    put('hand', x, 1.52, -183.8, face, { turn: -0.3 });
    put('tally', x, 1.5, -186.0, face);
  }
  const wings = [
    { row: BAYS.east, place: (at, y) => [at, y, COURT.east - OUT], face: PI },
    { row: BAYS.west, place: (at, y) => [at, y, COURT.west + OUT], face: 0 },
    { row: BAYS.south, place: (at, y) => [COURT.south + OUT, y, at], face: PI / 2 },
  ];
  for (const { row, place, face } of wings) {
    for (const bay of row) {
      const pier = bay.at + bay.width / 2 - 0.12;
      if (Math.abs(pier) > COURT.north - 0.5 && face !== PI / 2) continue;
      put('scrape', ...place(pier, near(0.8, 0.2)), face, { size: 0.8 });
      if (random() < 0.45) put('stain', ...place(near(pier, 0.1), near(1.7, 0.4)), face);
      if (random() < 0.3) put('tally', ...place(pier, 1.48), face);
      if (random() < 0.5) put('crack', ...place(bay.at + random.range(-0.6, 0.6), near(5.2, 0.2)), face, { turn: near(0, 0.6) });
    }
  }
  put('soot', OVEN.at, 4.9, COURT.east - OUT, PI, { size: 2.2 });
  put('star', STAIRS.x - 1.95, 1.75, COURT.west + OUT, 0, { size: 0.45 });

  for (const s of [-1, 1]) {
    for (let z = INN.east - 6; z > INN.west; z -= random.range(6, 11)) {
      const x = s * (INN.north + 0.06),
        face = (s * PI) / 2;
      put(random.pick(['crack', 'stain', 'scrape']), x, random.range(0.8, HEIGHT.wall - 2), z, face, {
        size: random.range(1, 1.8),
      });
    }
  }
  for (const at of [KITCHEN, HALT.hearth, TENTS.hearth, MERCHANTS.hearth, FORECOURT.hearth]) {
    put('soot', at.x, OUT, at.z, 'up', { size: 2.1, strength: 0.6, turn: random() * 6 });
  }
  for (let i = 0; i < 26; i++) {
    const x = random.range(COURT.south + 3, RAMP.x0 - 4),
      z = random.range(COURT.west + 3, COURT.east - 2);
    put(random.pick(['stain', 'stain', 'scrape']), x, OUT, z, 'up', {
      size: random.range(0.6, 1.5),
      strength: 0.4,
      turn: random() * 6,
    });
  }
  return marks;
}

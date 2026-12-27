import { house } from './house.js';
import { bath, kitchenGarden, littleSquare, manor, mosque, orchard, vineyard } from './landmarks.js';

/** Blocks of the town are this far apart, lanes included. */
export const PITCH = 45,
  LANE = 3.6;
const HALF = (PITCH - LANE) / 2;

export const SPECIAL = { mosque, bath, orchard, kitchenGarden, vineyard, littleSquare, manor };
export const GREEN = ['orchard', 'kitchenGarden', 'vineyard'];

/** Two rows of plots, back to back, each opening onto its own lane. */
export function plots(r) {
  const list = [],
    middle = r.range(-3.5, 3.5);
  for (const side of [-1, 1]) {
    const shares = Array.from({ length: r() < 0.5 ? 3 : 2 }, () => r.range(0.65, 1.4)),
      sum = shares.reduce((a, v) => a + v, 0);
    const room = HALF - side * middle;
    let x = -HALF;
    for (const share of shares) {
      const w = (share / sum) * HALF * 2;
      const d = room - r.range(0, 2.8),
        z = middle + (side * d) / 2;
      list.push({ x: x + w / 2, z, w: w - 0.1, d, turn: side > 0 ? 0 : Math.PI });
      x += w;
    }
  }
  return list;
}

/** Runs `make(trees)` with the builder moved to a spot inside the block it stands in. */
function within(b, { x, z, turn }, trees, make) {
  const from = b.matrix.clone(),
    c = Math.cos(turn),
    s = Math.sin(turn),
    own = [];
  b.matrix.multiply(from.clone().makeRotationY(turn).setPosition(x, 0, z));
  make(own);
  b.matrix.copy(from);
  for (const t of own) trees.push({ ...t, x: x + c * t.x + s * t.z, z: z - s * t.x + c * t.z });
}

/** One block round the builder's present place. Returns its trees in the block's own metres. */
export function quarter(b, kind, r, detail) {
  const trees = [];
  if (SPECIAL[kind]) SPECIAL[kind](b, r, detail, trees);
  else for (const plot of plots(r)) within(b, plot, trees, (own) => house(b, plot, r, detail, own));
  return trees;
}

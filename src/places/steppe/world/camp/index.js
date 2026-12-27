import { LAYOUT } from '../../layout.js';
import { buildCovers } from './covers.js';
import { buildFrame } from './frame.js';
import { furnish } from './inside.js';
import { GAP, TENT } from './shape.js';
import { buildYard } from './yard.js';

const { camp } = LAYOUT;

/** A family's trellis tent and what lies round it. */
export function buildCamp(site) {
  const k = site.kit('camp', camp.x, camp.z, camp.heading, 'camp');
  buildFrame(k);
  buildCovers(k);
  furnish(k);
  buildYard(k);
  walls(k, site);
}

function walls(k, site) {
  const PARTS = 22,
    step = (Math.PI * 2 - GAP * 2) / PARTS,
    r = TENT.radius + 0.05;
  for (let i = 0; i < PARTS; i++) {
    const angle = GAP + (i + 0.5) * step,
      p = k.f.point(Math.sin(angle) * r, 0, Math.cos(angle) * r);
    site.stopFoot({ type: 'box', x: p.x, z: p.z, w: step * r, d: 0.22, rot: k.f.heading + angle });
  }
  const { x, z } = camp;
  site.colliders.push({ type: 'circle', x, z, r: TENT.radius + 1.0, stops: 'camel' });
}

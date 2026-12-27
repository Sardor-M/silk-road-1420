import { muqarnasTier, ring, turned } from '../kit/turned.js';
import { Frame } from '../kit/builder.js';
import { rect } from '../kit/walls.js';
import { BODY, DOMES } from '../plan.js';

const SHAPE = { drum: 4.35, base: BODY.roof, script: 14.9, scriptTop: 17.1, spring: 18.1, apex: 25.4, ribs: 40 };

/** Ribbed turquoise domes on tall inscribed drums, one over each corner lecture hall. */
export function buildDomes(b) {
  DOMES.forEach(({ x, z }) => dome(b, x, z));
}

function dome(b, x, z) {
  const S = SHAPE,
    R = S.drum,
    o = { segments: 64 };
  octagon(b, x, z, R + 0.75, S.base - 0.2, 14.2);
  turned(
    b,
    'bannai_diagonal',
    x,
    z,
    [
      [R, 14.2],
      [R, S.script - 0.12],
    ],
    { ...o, repeats: 8 },
  );
  turned(
    b,
    'turquoise_glaze',
    x,
    z,
    [
      [R, S.script - 0.12],
      [R + 0.07, S.script - 0.09],
      [R + 0.07, S.script - 0.03],
      [R, S.script],
    ],
    {
      ...o,
      repeats: 22,
    },
  );
  turned(
    b,
    'kufic_band',
    x,
    z,
    [
      [R, S.script],
      [R, S.scriptTop],
    ],
    { ...o, repeats: 6, bandHeight: true },
  );
  turned(
    b,
    'mosaic_border',
    x,
    z,
    [
      [R, S.scriptTop],
      [R + 0.08, S.scriptTop + 0.05],
      [R + 0.08, S.scriptTop + 0.4],
      [R, S.scriptTop + 0.45],
    ],
    { ...o, repeats: 54 },
  );
  muqarnasTier(b, 'muqarnas', x, z, R, R + 0.42, S.scriptTop + 0.45, S.spring, S.ribs, false, { across: 4, up: 3 });
  // a full, slightly pointed curve that swells just past the drum
  const profile = [],
    H = S.apex - S.spring,
    W = R + 0.42;
  for (let i = 0; i <= 26; i++) {
    const t = i / 26,
      a = (t * Math.PI) / 2;
    const swell = 1 + 0.05 * Math.sin(Math.min(1, t * 2.4) * Math.PI);
    profile.push([Math.max(0.09, W * swell * Math.cos(a) ** (0.8 + 0.4 * t * t)), S.spring + H * Math.sin(a) ** 1.02 * (0.95 + 0.05 * t)]);
  }
  turned(b, 'turquoise_glaze', x, z, profile, { segments: S.ribs * 6, repeats: 20, lobes: S.ribs, lobeDepth: 0.05 });
  const y = S.apex;
  turned(
    b,
    'brass',
    x,
    z,
    [
      [0.1, y - 0.06],
      [0.24, y + 0.12],
      [0.3, y + 0.32],
      [0.2, y + 0.52],
      [0.06, y + 0.66],
      [0.05, y + 0.9],
      [0.15, y + 1.04],
      [0.15, y + 1.16],
      [0.04, y + 1.32],
      [0.012, y + 1.95],
    ],
    { segments: 14, repeats: 1 },
  );
}

function octagon(b, x, z, r, y0, y1) {
  const side = r * Math.tan(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      n = [Math.cos(a), 0, Math.sin(a)];
    rect(b, 'brick_plain', new Frame([x + n[0] * r, 0, z + n[2] * r], n), -side, y0, side, y1);
  }
  ring(b, 'brick_roof', x, z, SHAPE.drum - 0.1, r / Math.cos(Math.PI / 8), y1, true, { segments: 8 });
}

import { C, dot, each, INK, reseed, rnd, shape, stroke } from '../ui/route/brush.js';
import { FRAME, landOf, paintLayers } from '../ui/route/scenes/index.js';
import { tuft } from '../ui/route/scenes/figures.js';
import { calm, h } from '../ui/dom.js';

const BOX = `${FRAME.x} ${FRAME.y} ${FRAME.w} ${FRAME.h}`;
/** How far each sheet stands before the next one, in pixels. */
const DEPTHS = [-64, -26, 14, 56];

const svg = (inner, box = BOX) => `<svg viewBox="${box}" aria-hidden="true">${inner}</svg>`;

/** The piece of painted ground that the scene stands on. */
function plate({ ground, light }) {
  reseed(77);
  const spots = Array.from({ length: 16 }, () => [rnd(-150, 150), rnd(-34, 60), rnd(16, 44)]);
  const wash = ([x, y, r]) => `<ellipse cx="${x | 0}" cy="${y | 0}" rx="${r | 0}" ry="${(r * 0.4) | 0}" fill="${light}" opacity=".6"/>`;
  return (
    shape('M-196 6C-202 -36 -120 -62 -20 -62C100 -64 200 -38 196 4C200 60 96 94 -8 92C-116 94 -202 62 -196 6Z', ground, {
      line: 2,
    }) +
    each(spots, wash) +
    stroke('M-196 18C-120 40 -60 8 0 14S130 48 194 20', C.groundLight, 13) +
    stroke('M-196 18C-120 40 -60 8 0 14S130 48 194 20', C.shade, 1.6, 'stroke-dasharray="1 8"') +
    each(spots.slice(0, 7), ([x, y], i) => tuft(x, y, C.leaf, { flower: i % 2 ? C.red : null })) +
    dot(0, 14, 5, C.red, 1.6) +
    dot(0, 14, 2, INK)
  );
}

/** The painted scene of one place: sheets of paper, one behind the other, that stand up out of the map. */
function build(id) {
  const drawn = paintLayers(id),
    sheet = (body, i) => {
      const element = h('div.sheet');
      element.style.setProperty('--z', `${DEPTHS[i]}px`);
      element.style.setProperty('--turn', i);
      element.innerHTML = svg(`<g class="paper">${body}</g>${body}`);
      return element;
    };
  const cast = h('div.cast'),
    ground = h('div.plate');
  cast.innerHTML = svg(drawn.slice(0, 3).join(''));
  ground.innerHTML = svg(plate(landOf(id)), '-210 -100 420 200');
  return h('div.theatre', { ariaHidden: 'true' }, ground, cast, drawn.map(sheet));
}

/**
 * Keeps the scenes that have been shown. A finger or the mouse moves the eye a little to the side, which shows how far the
 * sheets stand apart.
 */
export function createTheatre() {
  const made = {},
    element = h('div.scene');
  const theatreOf = (id) => (made[id] ??= build(id));
  return {
    element,
    /** Paints a scene ahead of time. */
    prepare: (id) => void theatreOf(id),
    show(id) {
      const next = theatreOf(id);
      if (element.firstChild === next) return;
      element.replaceChildren(next);
      if (calm.matches) return;
      next.classList.add('folded');
      next.offsetWidth; // the folded sheets must have been laid out once, or they would not rise
      next.classList.remove('folded');
    },
    clear: () => element.replaceChildren(),
    /** x and y from -1 to 1: where the pointer is on the screen. */
    lean(x, y) {
      if (calm.matches) return;
      element.style.setProperty('--lean', `${(x * 7).toFixed(1)}deg`);
      element.style.setProperty('--nod', `${(y * -2.5).toFixed(1)}deg`);
    },
  };
}

import { h } from '../ui/dom.js';
import { STAR } from '../ui/girih.js';
import { invite } from './words.js';

const outline = `M${STAR.map(([x, y]) => `${(x * 6).toFixed(2)} ${(y * 6).toFixed(2)}`).join('L')}Z`;

function star() {
  const element = h('span.touch-star');
  element.innerHTML = `<svg viewBox="-11 -11 22 22" aria-hidden="true"><path d="${outline}"/></svg>`;
  return element;
}

/** Small glazed stars over the things around you, and an invitation beside the one you look at. */
export function createMark(ctx, { onTouch }) {
  const label = h('button.invitation', { type: 'button', onclick: () => onTouch() });
  const stars = Array.from({ length: 4 }, star);
  const element = h('div.marks', {}, stars, label);
  const { Vector3 } = ctx.THREE,
    spot = new Vector3();
  let shown = null;

  function project(point) {
    spot.copy(point).project(ctx.camera);
    return { x: (spot.x * 0.5 + 0.5) * innerWidth, y: (0.5 - spot.y * 0.5) * innerHeight, ahead: spot.z < 1 };
  }

  function update({ near, focus }) {
    stars.forEach((element, i) => {
      const thing = near[i],
        at = thing && project(thing.point);
      element.classList.toggle('shown', !!at?.ahead);
      element.classList.toggle('is-focus', !!thing && thing === focus);
      if (at?.ahead) element.style.translate = `${at.x.toFixed(1)}px ${at.y.toFixed(1)}px`;
    });
    if (focus !== shown) {
      shown = focus;
      label.classList.toggle('shown', !!focus);
      label.tabIndex = focus ? 0 : -1;
      if (focus) label.replaceChildren(h('kbd', {}, 'E'), h('span', {}, invite(focus)));
    }
    if (!focus) return;
    const { x, y } = project(focus.point),
      room = label.offsetWidth + 26;
    const left = x + room > innerWidth - 12 ? Math.max(12, x - room) : x + 22;
    label.style.translate = `${left.toFixed(1)}px ${Math.min(innerHeight - 70, Math.max(70, y)).toFixed(1)}px`;
  }

  return {
    element,
    update,
    hide() {
      update({ near: [], focus: null });
    },
    /** Is a tap at this point meant for the thing in focus? */
    meant({ x, y }, focus) {
      const at = project(focus.point);
      return Math.hypot(at.x - x, at.y - y) < 80;
    },
    translate() {
      shown = undefined;
    },
  };
}

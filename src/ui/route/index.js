import { calm, h } from '../dom.js';
import { text } from '../text.js';
import { STOPS } from './stops.js';
import { caravan, legs, paint } from './painting.js';
import '../../atlas/words.js';

const SVG = 'http://www.w3.org/2000/svg';
const ease = (x) => x * x * (3 - 2 * x);

/**
 * The painted map of the road. Three uses:
 *   between two places  { to, onRide }         the caravan walks as the next place loads
 *   leaving a place     { to }                 the same page, before anything has moved
 *   from the menu       { here, onChoose, onTour }  every stop can be opened, or all of them seen on one flight
 */
export function createRoute({ to = null, here = null, onRide, onChoose, onClose, onTour }) {
  const ids = Object.keys(STOPS),
    choosing = !!onChoose;
  const picture = document.createElementNS(SVG, 'svg');
  picture.setAttribute('role', 'img');
  const title = h('h1'),
    line = h('p.lead'),
    state = h('p.state', { role: 'status' });
  const ride = h('button.tile-button', { type: 'button', hidden: !onClose, onclick: () => (choosing ? onClose() : leave()) });
  const all = h('button.link', { type: 'button', hidden: !choosing, onclick: onTour });
  const label = h('div.label', {}, title, line, h('div.go', {}, ride, state), all);
  const names = ids.map((id) => h(choosing ? 'button.stop' : 'span.stop', { onclick: choosing ? () => onChoose(id) : null }));
  const element = h(choosing ? 'section.route.choosing' : 'section.route', {}, picture, h('div.names', {}, names), label);
  let layout = null,
    walked = null,
    marker = null,
    goal = 0,
    moved = 0,
    ready = false,
    handle = 0,
    last = performance.now();

  function arrange() {
    const next = innerWidth < innerHeight * 0.95 ? 'tall' : 'wide';
    if (next !== layout) {
      layout = next;
      element.classList.toggle('tall', layout === 'tall');
      const road = legs(layout),
        leg = road.find((l) => l.to === to);
      const done = road.slice(0, to ? road.indexOf(leg) : ids.indexOf(here));
      const red = (d, extra = '') => `<path d="${d}" class="ridden" ${extra}/>`;
      const { land, stops } = paint(layout);
      picture.innerHTML =
        land + done.map((l) => red(l.d)).join('') + (leg ? red(leg.d, 'data-leg') : '') + stops + `<g class="caravan">${caravan()}</g>`;
      picture.setAttribute('viewBox', layout === 'wide' ? '0 0 1600 900' : '0 0 900 1600');
      walked = picture.querySelector('[data-leg]');
      marker = picture.querySelector('.caravan');
      if (walked) {
        const l = walked.getTotalLength();
        walked.style.strokeDasharray = `${l} ${l + 20}`;
      }
    }
    const box = picture.getScreenCTM();
    names.forEach((el, i) => {
      const [x, y] = STOPS[ids[i]][layout];
      el.style.transform = `translate(${x * box.a + box.e}px, ${
        (y + (ids[i] === 'river' ? 52 : 14)) * box.d + box.f
      }px) translate(-50%, 0)`;
    });
    place();
  }

  function place() {
    let p = here && { x: STOPS[here][layout][0], y: STOPS[here][layout][1] },
      left = true;
    if (walked) {
      const l = walked.getTotalLength(),
        s = l * ease(moved);
      walked.style.strokeDashoffset = l - s;
      p = walked.getPointAtLength(s);
      left = walked.getPointAtLength(Math.min(l, s + 24)).x <= walked.getPointAtLength(Math.max(0, s - 24)).x;
    }
    if (p) {
      marker.setAttribute('transform', `translate(${p.x} ${p.y + 4 + Math.sin(moved * 160) * 0.8})${left ? '' : ' scale(-1 1)'}`);
    } else marker.setAttribute('visibility', 'hidden');
  }

  function tick(now) {
    handle = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const target = calm.matches ? 1 : goal;
    if (moved < target) {
      moved = calm.matches ? 1 : Math.min(target, moved + dt * 0.3);
      place();
    }
    if (ready && moved >= 1 && ride.hidden && onRide) {
      ride.hidden = false;
      state.textContent = '';
      ride.focus({ preventScroll: true, focusVisible: false });
    }
  }

  function leave() {
    element.classList.add('leaving');
    onRide();
    setTimeout(remove, 900);
  }
  function remove() {
    cancelAnimationFrame(handle);
    removeEventListener('resize', arrange);
    element.remove();
  }
  function translate() {
    names.forEach((el, i) => {
      el.textContent = text('stops')[ids[i]];
      el.classList.toggle('is-next', ids[i] === to);
    });
    if (choosing) {
      title.textContent = text('onTheWay');
      line.textContent = text('roadMapNote');
      ride.textContent = text('close');
      all.textContent = text('atlas').tour.start;
      return;
    }
    title.textContent = text('stops')[to];
    line.textContent = text('travelled')(STOPS[to].day, STOPS[to].km);
    ride.textContent = text('rideOn');
    state.textContent = ready ? '' : text('onTheWay');
  }

  addEventListener('resize', arrange);
  translate();
  return {
    element,
    translate,
    remove,
    /** Call once the element is in the page: the names are laid out in screen pixels. */
    begin() {
      arrange();
      void document.fonts?.ready.then(arrange);
      handle = requestAnimationFrame(tick);
    },
    setProgress(v) {
      goal = Math.max(goal, Math.min(0.92, v));
    },
    setReady() {
      ready = true;
      goal = 1;
    },
  };
}

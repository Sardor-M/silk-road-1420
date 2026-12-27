import './tour.css';
import './words.js';
import { ROAD } from '../places/index.js';
import { h } from '../ui/dom.js';
import { onLanguage, text } from '../ui/text.js';

/** The glazed star of the map, as a drawing: rings of colour, one in the other. */
const RINGS = [
  [30, '#fbfaf2'],
  [24.4, '#1c418d'],
  [16, '#fbfaf2'],
  [11.9, '#52c0bf'],
];
const corners = (radius) =>
  Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 ? radius * 0.765 : radius,
      a = (i * Math.PI) / 8;
    return `${(Math.sin(a) * r).toFixed(1)},${(-Math.cos(a) * r).toFixed(1)}`;
  }).join(' ');
const STAR = `<svg viewBox="-32 -32 64 64" aria-hidden="true">${RINGS.map(
  ([radius, colour]) => `<polygon points="${corners(radius)}" fill="${colour}"/>`,
).join('')}</svg>`;

/**
 * The slim line of the tour: the six stops, how far the flight has come, and what the visitor can do.
 *   stage: 'between' (over the land), 'flying', 'steered' (the visitor has taken over), 'over' (the last place has been seen)
 */
export function createLine({ onStop, onHold, onResume, onStay, onBack }) {
  const names = () => text('stops');
  let here = null,
    stage = 'between',
    held = false,
    occupied = false,
    free = false,
    shown = '';

  const stops = ROAD.map((id) => {
    const button = h('button.stop', { type: 'button', onclick: () => onStop(id) }, h('span.sign'), h('span.name'));
    button.querySelector('.sign').innerHTML = STAR;
    return button;
  });
  const threads = ROAD.slice(1).map(() => h('i.thread'));
  const line = h(
    'div.stops',
    {},
    stops.flatMap((stop, i) => (i ? [threads[i - 1], stop] : [stop])),
  );
  const act = (name, onclick) =>
    h(`button.slim.act.${name}`, { type: 'button', onclick: (e) => (onclick(), e.detail && e.currentTarget.blur()) });
  const pause = act('pause', onHold),
    onward = act('onward', onResume),
    stay = act('stay', onStay),
    back = act('back', onBack);
  const seen = h('p.seen', { role: 'status' });
  const element = h('nav.tour', {}, line, h('div.acts', {}, seen, onward, pause, stay, back));

  function draw() {
    const w = text('atlas').tour,
      at = ROAD.indexOf(here),
      over = stage === 'over',
      state = `${stage} ${held}`;
    element.ariaLabel = w.name;
    element.dataset.stage = stage;
    stops.forEach((stop, i) => {
      stop.querySelector('.name').textContent = names()[ROAD[i]];
      stop.classList.toggle('past', i < at);
      stop.disabled = !free;
      if (i === at) stop.setAttribute('aria-current', 'step');
      else stop.removeAttribute('aria-current');
      stop.ariaLabel = `${names()[ROAD[i]]}, ${i + 1} / ${ROAD.length}`;
    });
    threads.forEach((thread, i) => i !== at && thread.style.setProperty('--done', i < at ? '1' : '0'));
    pause.hidden = stage !== 'flying';
    pause.textContent = held ? w.resume : w.pause;
    onward.hidden = stage !== 'steered';
    onward.disabled = occupied;
    onward.textContent = w.resume;
    stay.textContent = w.stay;
    back.hidden = !over;
    back.textContent = text('atlas').back;
    seen.hidden = !over;
    seen.textContent = w.over;
    if (over && shown !== state) stay.focus({ preventScroll: true, focusVisible: false });
    shown = state;
  }
  const stopListening = onLanguage(draw);

  return {
    element,
    /** next: { here, stage, held, occupied, free }; occupied: a scene on foot is under way, free: a stop can be chosen. */
    show(next) {
      ({ here, stage, held, occupied, free } = next);
      draw();
    },
    /** progress: how much of the flight through this place is done, 0..1. */
    advance(progress) {
      threads[ROAD.indexOf(here)]?.style.setProperty('--done', String(progress));
    },
    remove() {
      stopListening();
      element.remove();
    },
  };
}

import './stage.css';
import { h } from '../ui/dom.js';
import { camel, carpet } from '../ui/route/scenes/figures.js';
import { FRAME } from '../ui/route/scenes/index.js';
import { createTheatre } from './theatre.js';

const MARGIN = 30,
  NARROW = 700,
  TALL = FRAME.h / FRAME.w,
  SVG = 'http://www.w3.org/2000/svg';
/** What of the frame is really painted, in shares of its size: beside its middle, and above and below the ground. */
const HALF = 0.47,
  ABOVE = 0.74,
  BELOW = 0.27;
/** How large the star of a place becomes under the pointer, how far the scene stands from it, and the words from the scene. */
const STAR = 48,
  APART = 100,
  UNDER = 8;
/** Where free land lies round each star, in degrees from the east against the clock: desert, lakes, no road and no names. */
const FREE = { tashkent: 187, river: 176, steppe: 163, inn: 156, pass: 155, samarkand: 114 };
/** Other distances and directions, for a crowded screen or near its edge. */
const FARTHER = [1, 0.6, 1.6, 2.4],
  ROUND = Array.from({ length: 24 }, (_, i) => i * 15);
/** Points on the line that must not touch anything. */
const ALONG = Array.from({ length: 14 }, (_, i) => (i + 1) / 15),
  screen = () => [12, 12, innerWidth - 12, innerHeight - 12];
/** Steps on the way from a star to its scene. */
const WAY = Array.from({ length: 11 }, (_, i) => i / 10);
const ICONS = { carpet: carpet(0, 0), camel: camel(4, 0) };

const overlap = (a, b) =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  mix = (a, b, k) => a + (b - a) * k;
const inside = ([x, y], box, room = 0) => x > box[0] - room && x < box[2] + room && y > box[1] - room && y < box[3] + room;
/** How far a point is from a box. */
const gap = ([x, y], box) => Math.hypot(Math.max(box[0] - x, x - box[2], 0), Math.max(box[1] - y, y - box[3], 0));

/** What a place takes up on the map: its sign with the point on the ground, and its name. */
function boxesOf([x, y, drop, side, wide, size]) {
  const half = size / 2 + 6,
    end = x + side * (half + wide);
  return {
    sign: [x - half, y - half, x + half, Math.max(y + half, y + drop + 6)],
    name: [Math.min(x, end), y - 17, Math.max(x, end), y + 17],
  };
}

/** Points along the road: it runs almost straight from place to place. */
const alongRoad = (spots) =>
  spots.slice(1).flatMap((b, i) => {
    const a = spots[i];
    return Array.from({ length: 12 }, (_, k) => [mix(a[0], b[0], k / 12), mix(a[1] + a[2], b[1] + b[2], k / 12)]);
  });
/** A gentle curve from the edge of the star, first upwards and past the name, then level into the painted ground. */
function curve([x, y], level) {
  const far = Math.hypot(x, y),
    rise = y < 0 ? 0.9 : 0.25,
    long = Math.hypot(x / far, y / far - rise);
  const start = [x / far / long, (y / far - rise) / long];
  const from = start.map((v) => v * (STAR / 2 + 7));
  return [from, [from[0] + start[0] * far * 0.3, from[1] + start[1] * far * 0.3], [x + level * Math.min(far * 0.36, 70), y], [x, y]];
}
const pointOn = ([a, b, c, d], t) =>
  [0, 1].map((i) => a[i] * (1 - t) ** 3 + 3 * b[i] * t * (1 - t) ** 2 + 3 * c[i] * t * t * (1 - t) + d[i] * t ** 3);

/**
 * A place on the map that has caught the eye. First a dotted line runs from its star to a free spot, where the painted scene
 * unfolds, with one line of words and a button below it.
 * Once the place is settled on, the scene stands in the middle and the two ways to travel are offered below it.
 *   onGo(by)          'carpet' or 'camel'
 *   onOpen()          the scene, its button or the line have been clicked
 *   onHold(inside)    the mouse has come upon one of them, or has left it
 *   texts()           elements of the page that the scene should not cover
 */
export function createStage({ onGo, onOpen, onHold, texts }) {
  const theatre = createTheatre();
  const says = h('p.says', { ariaHidden: 'true' }),
    label = h('span.face');
  // the star itself has the place in the order of the Tab key
  const go = h('button.go', { type: 'button', tabIndex: -1 }, label);
  const below = h('div.below', {}, says, go);
  const title = h('h2', { id: 'stage-title' }),
    today = h('p.today'),
    ways = {};
  for (const by of ['carpet', 'camel']) {
    const icon = h('span.sketch'),
      what = h('span.what'),
      how = h('span.how');
    icon.innerHTML = `<svg viewBox="-60 -62 100 68" aria-hidden="true"><g class="paper">${ICONS[by]}</g>${ICONS[by]}</svg>`;
    const button = h(
      `button.way.${by}`,
      { type: 'button', onclick: () => onGo(by) },
      h('span.face', {}, icon, h('span.text', {}, what, how)),
    );
    ways[by] = { button, what, how };
  }
  const choice = h('div.offer', { role: 'group' }, title, today, h('div.ways', { onkeydown: walk }, ways.carpet.button, ways.camel.button));
  choice.setAttribute('aria-labelledby', title.id);
  const byMouse = (inside) => (e) => e.pointerType === 'mouse' && onHold(inside);
  const figure = h('div.figure', {}, theatre.element),
    thread = document.createElementNS(SVG, 'svg');
  thread.setAttribute('class', 'thread');
  thread.innerHTML =
    '<mask id="thread-drawn" maskUnits="userSpaceOnUse" x="-900" y="-900" width="1800" height="1800">' +
    '<path class="drawn" pathLength="1"/></mask>' +
    '<path class="reach"/><g mask="url(#thread-drawn)"><path class="shade"/><path class="dashes"/></g><circle r="4.5"/>';
  const group = h(
    'div.group',
    {
      onpointerenter: byMouse(true),
      onpointerleave: byMouse(false),
      onmousedown: (e) => e.preventDefault(), // or the star would lose the focus, and the scene close, before the click
      onclick: onOpen,
    },
    figure,
    below,
  );
  group.prepend(thread);
  const spot = h('div.spot', {}, group),
    element = h('div.stage', {}, spot, choice);
  let shown = null,
    from = null,
    covers = null,
    home = null,
    settled = false,
    homing = false,
    spots = {},
    leaving = 0;

  const small = () => Number(getComputedStyle(element).getPropertyValue('--small'));

  /** The arrow keys go from one way to the other. */
  function walk(e) {
    if (!e.key.startsWith('Arrow')) return;
    const forward = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    ways[forward ? 'camel' : 'carpet'].button.focus();
    e.preventDefault();
  }

  /** Where the scene stands: on the free land of its place, or else where it hides least and stays on the screen. */
  function choosePlace(own) {
    const wide = figure.offsetWidth * small(),
      tall = wide * TALL,
      half = wide * HALF,
      star = [own[0], own[1]];
    const words = below.offsetWidth / 2,
      high = tall * (ABOVE + BELOW) + UNDER + below.offsetHeight,
      room = Math.max(half, words);
    const places = Object.values(spots).filter(Boolean),
      names = places.map(boxesOf),
      road = alongRoad(places);
    const kept = texts()
      .map((it) => it.getBoundingClientRect())
      .map((it) => [it.left, it.top, it.right, it.bottom]);
    const full = [...names.flatMap((it) => [it.sign, it.name]), ...kept];

    /** What a line to one side of the scene costs: over names, over its own words or out of the screen. */
    const lineTo = (side, ground, parts) => {
      const line = curve([ground[0] + side * (half + 7), ground[1]], side);
      const dots = ALONG.map((t) => pointOn(line, t).map((v, i) => v + star[i]));
      const hits = (at) => names.some((it) => inside(at, it.name, 3)) || parts.some((it) => inside(at, it, 8)) || !inside(at, screen());
      return { line, cost: dots.filter(hits).length * 1500 + Math.hypot(...line[3]) * 12 };
    };
    let best = null;
    for (const [turn, more] of [FREE[shown], ...ROUND].flatMap((it) => FARTHER.map((k) => [it, k]))) {
      const a = (turn * Math.PI) / 180,
        along = [Math.cos(a), -Math.sin(a)],
        wanted = STAR / 2 + APART * more;
      let far = wanted;
      while (Math.hypot(...along.map((v, i) => Math.max(0, Math.abs(v * far) - [half, high / 2][i]))) < wanted) far += 4;
      const x = clamp(star[0] + along[0] * far, MARGIN + room, innerWidth - MARGIN - room);
      const top = clamp(star[1] + along[1] * far - high / 2, MARGIN, innerHeight - MARGIN - high),
        foot = top + tall * (ABOVE + BELOW);
      const parts = [
        [x - half, top, x + half, foot],
        [x - words, foot, x + words, top + high],
      ];
      const ground = [x - star[0], top + tall * ABOVE - star[1]];
      const { line, cost: way } = [-1, 1].map((side) => lineTo(side, ground, parts)).sort((p, q) => p.cost - q.cost)[0];
      const hidden = parts.reduce((sum, part) => sum + full.reduce((area, it) => area + overlap(part, it), 0), 0);
      const cost =
        hidden * 60 +
        way +
        road.filter((at) => parts.some((it) => inside(at, it, 6))).length * 1500 +
        Math.abs(Math.min(...parts.map((it) => gap(star, it))) - STAR / 2 - APART) * 60 +
        (turn === FREE[shown] ? 0 : 9000);
      if (!best || cost < best.cost) {
        best = { cost, ground, line, box: [x - room, top, x + room, top + high], under: tall * BELOW + UNDER };
      }
    }
    return best;
  }
  function stand(own) {
    const {
      ground: [dx, dy],
      line,
      box,
      under,
    } = choosePlace(own);
    from = own;
    covers = box.map((v, i) => v - own[i % 2]);
    group.style.setProperty('--dx', `${Math.round(dx)}px`);
    group.style.setProperty('--dy', `${Math.round(dy)}px`);
    group.style.setProperty('--under', `${Math.round(under)}px`);
    const [a, b, c, d] = line.map((at) => at.map((v) => v.toFixed(1)).join(' '));
    for (const path of thread.querySelectorAll('path')) path.setAttribute('d', `M${a}C${b} ${c} ${d}`);
    thread.lastChild.setAttribute('transform', `translate(${d})`);
  }
  const moveTo = (x, y) => (spot.style.transform = `translate(${x}px, ${y}px)`);
  /** Keeps the scene with its place, and looks for another side only when the place has moved far. */
  function place() {
    const own = spots[shown];
    if (!own || settled || homing) return;
    if (!from || Math.hypot(own[0] - from[0], own[1] - from[1]) > 160) stand(own);
    moveTo(own[0], own[1]);
  }
  function reset() {
    clearTimeout(leaving);
    for (const { button } of Object.values(ways)) button.classList.remove('taken', 'passed');
    element.classList.remove('shown', 'settled', 'homing', 'home');
    settled = homing = false;
  }
  choice.inert = true;

  return {
    element,
    prepare: theatre.prepare,
    lean: theatre.lean,
    write(id, w) {
      const { was, now, short, note } = w.places[id];
      says.textContent = short;
      label.textContent = w.go;
      title.textContent = was;
      today.textContent = [`${w.today}: ${now}.`, note].filter(Boolean).join(' ');
      for (const by of Object.keys(ways)) {
        ways[by].what.textContent = w[by].what;
        ways[by].how.textContent = w[by].how;
      }
    },
    /** now: where all places are on the screen, by name. */
    point(id, now) {
      reset();
      shown = id;
      from = null;
      theatre.show(id);
      this.follow(now);
      element.offsetWidth; // the line must have been laid out once, or it would not draw itself
      element.classList.add('shown');
    },
    /** Makes the scene the centre piece. Returns the height on the screen at which its place should come to lie. */
    settle() {
      if (!settled) home = homing ? home : spots[shown];
      settled = true;
      homing = false;
      element.classList.remove('homing', 'home');
      const tall = figure.offsetWidth * TALL,
        above = tall * (ABOVE + 0.04),
        below = tall * BELOW + 14;
      // on a narrow screen the buttons lie where the thumb reaches them, else everything stands in the middle
      const top =
        innerWidth < NARROW
          ? innerHeight - choice.offsetHeight - 26
          : (innerHeight - above - below - choice.offsetHeight) / 2 + above + below;
      choice.style.top = `${Math.round(top)}px`;
      choice.inert = false;
      element.classList.add('settled');
      theatre.lean(0, 0);
      // it travels there by itself: the map sends its positions too unevenly for so large a picture
      moveTo(innerWidth / 2, Math.round(top - below));
      ways.carpet.button.focus({ preventScroll: true, focusVisible: false });
      return Math.round(top - below);
    },
    /** Shows for a moment which way has been taken. */
    take(by) {
      for (const [name, { button }] of Object.entries(ways)) button.classList.add(name === by ? 'taken' : 'passed');
    },
    /** Sends the scene back to its star, which the map meanwhile brings to where it was. */
    unsettle() {
      settled = false;
      homing = true;
      choice.inert = true;
      element.classList.remove('settled');
      element.classList.add('homing');
      moveTo(home[0], home[1]);
    },
    /** The map stands still again: from here on the scene follows its star. */
    arrive() {
      homing = false;
      element.classList.replace('homing', 'home');
      place();
      setTimeout(() => element.classList.remove('home'), 300);
    },
    follow(now) {
      spots = now;
      place();
    },
    close() {
      reset();
      choice.inert = true;
      shown = null;
      leaving = setTimeout(theatre.clear, 320);
    },
    contains: (node) => element.contains(node),
    /** Whether a point of the screen lies on the scene, or anywhere on the broad way to it from its star. */
    near(at) {
      if (!shown || !covers || !spots[shown]) return false;
      const point = [at[0] - spots[shown][0], at[1] - spots[shown][1]],
        star = [-STAR / 2, -STAR / 2, STAR / 2, STAR / 2];
      return WAY.some((t) =>
        inside(
          point,
          star.map((v, i) => mix(v, covers[i], t)),
          18,
        ),
      );
    },
  };
}

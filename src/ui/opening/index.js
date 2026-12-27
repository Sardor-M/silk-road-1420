import { h, calm, store } from '../dom.js';
import { text, onLanguage } from '../text.js';

const TURN = 6500; // how long each story stays, ms
let current = null;

/** The first thing on the page: the caravan by night, the title, and short true stories while the place loads. */
export function beginOpening() {
  const canvas = h('canvas.scene', { ariaHidden: 'true' });
  const title = h('h1'),
    line = h('p.lead'),
    story = h('p.story');
  const state = h('p.state', { role: 'progressbar', ariaValueMin: '0', ariaValueMax: '100' });
  const ride = h('button.tile-button', { type: 'button', onclick: leave }),
    note = h('p.state');
  const stops = h('button.link', { type: 'button', onclick: () => handlers?.onRoad() });
  const waiting = h('div.waiting', {}, story, state),
    done = h('div.done', { hidden: true }, h('div.go', {}, ride, note), stops);
  const element = h('section.opening', {}, canvas, h('div.words', {}, title, line, h('div.turn', {}, waiting, done)));
  let handlers = null,
    goal = 0,
    percent = 0,
    ready = false,
    left = false,
    removed = false,
    number = store.get('story', 0);
  const born = performance.now(),
    street = document.getElementById('view');

  // the scene has a thread of its own where the browser allows it
  let pictured,
    call,
    worker = null;
  const seen = new Promise((resolve) => {
    pictured = resolve;
  });
  const heard = (what, pace) => {
    if (pace) element.dataset.pace = JSON.stringify(pace);
    if (what === 'pictured') pictured();
    if (what === 'opened') finish();
    if (what === 'gone') remove();
  };
  const size = () => [innerWidth, innerHeight, devicePixelRatio];
  const options = { still: calm.matches, folder: new URL('opening/', document.baseURI).href, size: size() };
  const early = [];
  call = (...a) => early.push(a);
  async function here() {
    const { runScene } = await import('./run.js'),
      scene = runScene(canvas, options, heard);
    call = (name, ...args) => scene[name](...args);
    early.forEach((a) => call(...a));
  }
  /** If the scene cannot be drawn, the words and the button do without it. */
  function withoutScene(reason) {
    if (removed) return;
    console.warn('[opening] no scene:', reason);
    call = (name) => {
      if (name === 'setReady') finish();
      if (name === 'leave') remove();
    };
    pictured();
    if (ready) finish();
    if (left) remove();
  }
  if (canvas.transferControlToOffscreen && window.Worker) {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => heard(data.name, data.pace);
    worker.onerror = (e) => withoutScene(e.message);
    const off = canvas.transferControlToOffscreen();
    worker.postMessage({ canvas: off, ...options }, [off]);
    call = (name, ...args) => worker.postMessage({ call: name, with: args });
  } else {
    here().catch(withoutScene);
  }

  const resized = () => call('resize', ...size());
  addEventListener('resize', resized);

  function tell() {
    number = (number + 1) % text('stories').length;
    store.set('story', number);
    story.classList.remove('told');
    setTimeout(
      () => {
        story.textContent = text('stories')[number];
        story.classList.add('told');
      },
      story.textContent ? 700 : 60,
    );
  }
  const telling = setInterval(tell, TURN);
  // before the first module arrives nobody can count, so the light creeps a little on its own
  const counting = setInterval(() => {
    setGoal(0.1 * (1 - Math.exp((born - performance.now()) / 5000)));
    if (percent < goal * 100) {
      percent = Math.min(goal * 100, percent + Math.max(0.6, (goal * 100 - percent) * 0.12));
      count();
    }
  }, 80);
  const count = () => {
    const n = Math.floor(percent);
    state.textContent = `${text('loading')} ${n}%`;
    state.setAttribute('aria-valuenow', n);
  };
  function setGoal(v) {
    if (v <= goal) return;
    goal = Math.min(1, v);
    call('setGoal', goal);
  }

  function finish() {
    if (removed) return;
    clearInterval(telling);
    clearInterval(counting);
    done.hidden = false;
    element.classList.add('ready');
    if (handlers?.straightOn) {
      leave();
      return;
    }
    ride.focus({ preventScroll: true, focusVisible: false });
  }
  function leave() {
    if (left || !handlers) return;
    left = true;
    element.classList.add('leaving');
    street.classList.remove('seen-through');
    call('leave');
    handlers.onRide();
  }
  function remove() {
    if (removed) return;
    removed = true;
    current = null;
    clearInterval(telling);
    clearInterval(counting);
    removeEventListener('resize', resized);
    quiet();
    if (worker) worker.terminate();
    else call('stop');
    street.classList.remove('seen-through');
    element.remove();
  }
  function translate() {
    title.textContent = text('title');
    line.textContent = text('intro');
    ride.textContent = text('ride');
    note.textContent = text('soundNote');
    state.ariaLabel = text('loading');
    stops.textContent = text('chooseStop');
    if (story.textContent) story.textContent = text('stories')[number];
    count();
  }
  const quiet = onLanguage(translate);
  translate();
  tell();
  document.getElementById('ui').replaceChildren(element);
  street.classList.add('seen-through');
  current = {
    element,
    translate,
    remove,
    pictured: seen,
    setProgress: setGoal,
    setReady() {
      ready = true;
      setGoal(1);
      call('setReady');
    },
    attach(on) {
      handlers = on;
    },
  };
  return current;
}
/** The opening that is on the page, if there is one. */
export const currentOpening = () => current;

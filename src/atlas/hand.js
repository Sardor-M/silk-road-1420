const CLICK = 9;
const KEYS = {
  ArrowLeft: { east: -90 },
  ArrowRight: { east: 90 },
  ArrowUp: { north: 70 },
  ArrowDown: { north: -70 },
  Equal: { zoom: 0.8 },
  NumpadAdd: { zoom: 0.8 },
  Minus: { zoom: 1.25 },
  NumpadSubtract: { zoom: 1.25 },
};

/**
 * Mouse, fingers and keys on the map.
 *   send(kind, data)  passes on 'down', 'move', 'up', 'wheel' and 'nudge'
 *   resting()         true while the map does not listen
 *   onDrag(touch)     the pointer has moved too far for a click
 */
export function createHand(element, { send, resting, onDrag }) {
  const from = new Map(),
    off = new AbortController(),
    { signal } = off;
  let moved = 0;

  element.addEventListener('pointerdown', (e) => {
    from.set(e.pointerId, [e.clientX, e.clientY]);
    moved = 0;
    if (resting() || e.target.closest('.tools, .foot, .whole-road')) return;
    send('down', { id: e.pointerId, x: e.clientX, y: e.clientY, turn: e.button === 2 || e.shiftKey });
  });
  addEventListener(
    'pointermove',
    (e) => {
      const start = from.get(e.pointerId);
      if (!start) return;
      moved = Math.max(moved, Math.hypot(e.clientX - start[0], e.clientY - start[1]));
      send('move', { id: e.pointerId, x: e.clientX, y: e.clientY });
      if (moved > CLICK) onDrag(e.pointerType !== 'mouse');
    },
    { signal },
  );
  for (const end of ['pointerup', 'pointercancel']) {
    addEventListener(end, (e) => from.delete(e.pointerId) && send('up', { id: e.pointerId }), { signal });
  }
  element.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      // lines are turned into pixels, and a pinch on a trackpad comes as a very small turn of the wheel with Ctrl
      const pixels = e.deltaY * (e.deltaMode ? 30 : e.ctrlKey ? 4 : 1);
      if (!resting()) send('wheel', { delta: pixels, x: e.clientX, y: e.clientY });
    },
    { passive: false },
  );
  element.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener(
    'keydown',
    (e) => {
      // with these the keys belong to the browser: zoom, back
      if (resting() || !KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey) return;
      send('nudge', KEYS[e.code]);
      e.preventDefault();
    },
    { signal },
  );

  return {
    /** True if the last press was a drag and not a click. */
    get dragged() {
      return moved > CLICK;
    },
    remove: () => off.abort(),
  };
}

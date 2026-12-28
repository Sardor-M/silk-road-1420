const KEYS = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, 1],
  KeyW: [0, 1],
  ArrowDown: [0, -1],
  KeyS: [0, -1],
};
const SWIPE = 34; // pixels a finger or mouse goes before it means a direction

/** Mouse, finger and keys for the traditional games, kept away from the ride while one is played. */
export function createPointer() {
  const down = new Set(),
    state = {
      x: 0,
      y: 0,
      keys: { x: 0, y: 0 },
      held: false,
      pressed: false,
      released: false,
      moved: false,
      flick: null,
      touch: false,
      pick: null,
      client: { x: innerWidth / 2, y: innerHeight / 2 },
    };
  let active = false,
    from = null,
    finger = null, // the first one down plays, others do not disturb it
    area = null,
    primary = null,
    leave = null;

  const place = (e) => {
    state.x = (e.clientX / innerWidth) * 2 - 1;
    state.y = 1 - (e.clientY / innerHeight) * 2;
    state.client.x = e.clientX;
    state.client.y = e.clientY;
    state.touch = e.pointerType === 'touch';
    state.moved = true;
  };
  function press() {
    state.held = state.pressed = true;
  }
  function release() {
    if (state.held) state.released = true;
    state.held = false;
  }
  function keydown(e) {
    if (!active || e.metaKey || e.ctrlKey || e.altKey || e.code === 'KeyM' || e.code === 'Tab') return;
    e.stopImmediatePropagation();
    if (e.code === 'Escape' || (e.code === 'KeyX' && primary)) {
      leave?.();
      return;
    }
    const button = e.target?.closest?.('button'),
      go = e.code === 'Space' || e.code === 'Enter';
    if (button && go) return;
    if (primary && (go || e.code === 'KeyE')) {
      if (!e.repeat) primary.click();
      e.preventDefault();
      return;
    }
    if (KEYS[e.code]) {
      down.add(e.code);
      if (!e.repeat) {
        const [x, y] = KEYS[e.code];
        state.flick = { x, y };
        state.moved = false;
      }
      e.preventDefault();
    }
    if (go) {
      if (!e.repeat) press();
      e.preventDefault();
    }
  }
  function keyup(e) {
    down.delete(e.code);
    if (active && (e.code === 'Space' || e.code === 'Enter')) release();
  }
  addEventListener('keydown', keydown, true);
  addEventListener('keyup', keyup, true);
  addEventListener('blur', () => {
    down.clear();
    finger = null;
    release();
  });

  Object.assign(state, {
    on(is) {
      active = is;
      state.clear();
    },
    /** The button that Space, Enter and E press, and what Escape does. */
    meaning(button, away) {
      primary = button;
      leave = away;
    },
    listen(element) {
      area = element;
      area.addEventListener('pointerdown', (e) => {
        if (e.target !== area || (finger !== null && finger !== e.pointerId)) return;
        finger = e.pointerId;
        place(e);
        press();
        from = { x: e.clientX, y: e.clientY };
        area.setPointerCapture(e.pointerId);
      });
      area.addEventListener('pointermove', (e) => {
        if (finger !== null && e.pointerId !== finger) return;
        place(e);
        if (!from) return;
        const dx = e.clientX - from.x,
          dy = from.y - e.clientY;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
        state.flick = Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
        from = null;
      });
      const up = (e) => {
        if (e.pointerId !== finger) return;
        finger = null;
        from = null;
        release();
      };
      area.addEventListener('pointerup', up);
      area.addEventListener('pointercancel', up);
      area.addEventListener('lostpointercapture', up);
      area.addEventListener('contextmenu', (e) => e.preventDefault());
    },
    clear() {
      down.clear();
      state.held = state.pressed = state.released = false;
      state.flick = null;
      from = finger = null;
    },
    /** Presses last one frame. */
    after() {
      state.pressed = state.released = false;
      state.flick = null;
    },
    /** Steering: the arrow keys while they are held, otherwise where the pointer is. */
    steer(reach = 0.6) {
      let x = 0,
        y = 0;
      for (const code of down) {
        x += KEYS[code][0];
        y += KEYS[code][1];
      }
      if (x || y) {
        state.moved = false;
        return { x: Math.sign(x), y: Math.sign(y), keys: true };
      }
      if (!state.moved) return { x: 0, y: 0, keys: true };
      const limit = (v) => Math.max(-1, Math.min(1, v / reach));
      return { x: limit(state.x), y: limit(state.y), keys: false };
    },
  });
  return state;
}

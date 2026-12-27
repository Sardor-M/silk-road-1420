const ACTIONS = {
  KeyV: 'view',
  KeyT: 'time',
  KeyP: 'photo',
  KeyH: 'hud',
  KeyM: 'sound',
  KeyR: 'reset',
  Escape: 'menu',
  KeyE: 'touch',
  KeyB: 'bell',
  Digit1: 'onFoot',
  Digit2: 'onCamel',
  Digit3: 'onCarpet',
  Slash: 'keys',
  KeyC: 'call',
  KeyN: 'notebook',
  KeyF: 'fly',
  KeyJ: 'journal',
  KeyX: 'refuse',
  KeyQ: 'greet',
  Space: 'jump',
};
const PAD_ACTIONS = { 1: 'call', 2: 'touch', 3: 'fly', 8: 'notebook', 9: 'menu' };
const DRAG = { x: 0.0042, y: 0.0032 },
  LOCKED = { x: 0.0021, y: 0.0019 },
  THUMB = { x: 0.0062, y: 0.005 };
const STICK = 56; // pixels from a thumb's first touch to a full step
const AIR_STICK = 84; // pixels to a full turn of the carpet
const HURRY_UP = 64; // pixels a finger is pushed up to make the camel run
const AIM_REST = 0.07; // share of the picture around its middle where the mouse steers nowhere
const TAP = { ms: 300, pixels: 9 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dead = (v = 0) => (Math.abs(v) < 0.14 ? 0 : v);
/** Gentle around the middle, full at the rim. */
const soften = (v) => Math.sign(v) * clamp((Math.abs(v) - AIM_REST) / (0.8 - AIM_REST), 0, 1) ** 1.5;

/**
 * Keyboard, mouse, touch and gamepad, all turned into the same few numbers.
 * mode 'ride': throttle, steer and hurry drive the camel, lookX and lookY turn the head and drift back.
 * mode 'air': fly steers the carpet: steer 1 left .. -1 right, climb and lift 1 up .. -1 down; the mouse steers by where it is.
 * mode 'tour': dragging turns the head as in 'ride', and fly.taken tells that the visitor wants to steer.
 * mode 'foot': walk is the way to go, x to the right and z ahead, -1..1; takeLook() gives the turn of the head since the last call.
 */
export function createInput(canvas, events) {
  const keys = new Set(),
    fingers = new Map(),
    held = new Set();
  const state = {
    mode: 'ride',
    throttle: 0,
    steer: 0,
    hurry: false,
    gallop: false,
    lookX: 0,
    lookY: 0,
    any: false,
    draw: false,
    aim: 0,
    bow: false,
    walk: { x: 0, z: 0 },
    thumb: null,
  };
  state.fly = { steer: 0, climb: 0, lift: 0, faster: false, slower: false, rush: false, taken: false };
  const aim = { x: 0, y: 0 };
  const look = { x: 0, y: 0 };
  let mouse = null,
    lookIdle = 0,
    aiming = false;

  const locked = () => document.pointerLockElement === canvas;

  function turnHead(dx, dy, speed) {
    state.lookX -= dx * speed.x;
    state.lookY = clamp(state.lookY - dy * speed.y, -0.9, 1.0);
    lookIdle = 0;
  }

  function turn(dx, dy, speed) {
    if (state.mode === 'ride' || state.mode === 'tour') {
      turnHead(dx, dy, speed);
      return;
    }
    look.x -= dx * speed.x;
    look.y -= dy * speed.y;
  }

  // macOS never tells that a key was released while Cmd was held
  const shortcut = (e) => {
    if (e.key === 'Meta') keys.clear();
  };
  addEventListener('keydown', (e) => {
    shortcut(e);
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    keys.add(e.code);
    if (ACTIONS[e.code]) events.emit('action', ACTIONS[e.code]);
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => {
    shortcut(e);
    keys.delete(e.code);
  });
  const letGo = () => {
    aim.x = aim.y = 0;
  };
  addEventListener('blur', () => {
    keys.clear();
    letGo();
    aiming = state.bow = false;
  });
  document.documentElement.addEventListener('mouseleave', letGo);

  canvas.addEventListener('pointerdown', (e) => {
    const finger = { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, since: performance.now(), moved: 0 };
    if (e.pointerType === 'touch') {
      finger.walks = state.mode === 'foot' && e.clientX < innerWidth * 0.45 && ![...fingers.values()].some((f) => f.walks);
      fingers.set(e.pointerId, finger);
    } else {
      mouse = finger;
      finger.aims = aiming = e.button === 2;
    }
    if (!locked()) canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (locked()) {
      turn(e.movementX, e.movementY, LOCKED);
      return;
    }
    if (e.pointerType !== 'touch') {
      aim.x = (e.clientX / innerWidth) * 2 - 1;
      aim.y = 1 - (e.clientY / innerHeight) * 2;
    }
    const touch = e.pointerType === 'touch',
      finger = touch ? fingers.get(e.pointerId) : mouse;
    if (!finger && !touch && state.draw && state.mode !== 'air') turn(e.movementX, e.movementY, LOCKED);
    if (!finger) return;
    const dx = e.clientX - finger.x,
      dy = e.clientY - finger.y;
    finger.x = e.clientX;
    finger.y = e.clientY;
    finger.moved += Math.abs(dx) + Math.abs(dy);
    if (!touch) turn(dx, dy, DRAG);
    else if (state.mode === 'tour' || (state.mode === 'foot' && !finger.walks)) turn(dx, dy, THUMB);
  });
  const lift = (e) => {
    const finger = e.pointerType === 'touch' ? fingers.get(e.pointerId) : mouse;
    fingers.delete(e.pointerId);
    if (e.pointerType !== 'touch') {
      mouse = null;
      aiming = false;
    }
    if (!finger || e.type === 'pointercancel') return;
    const quick = performance.now() - finger.since < TAP.ms && finger.moved < TAP.pixels && !finger.aims;
    if (quick) events.emit('tap', { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' });
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const down = (...codes) => codes.some((code) => keys.has(code));
  const axis = (more, less) => (more ? 1 : 0) - (less ? 1 : 0);

  function gamepad() {
    const pad = navigator.getGamepads?.().find(Boolean);
    if (!pad) return null;
    for (const [button, action] of Object.entries(PAD_ACTIONS)) {
      const pressed = !!pad.buttons[button]?.pressed;
      if (pressed && !held.has(button)) events.emit('action', action);
      if (pressed) held.add(button);
      else held.delete(button);
    }
    return pad;
  }

  function ride(dt, pad) {
    let throttle = axis(down('KeyW', 'ArrowUp'), down('KeyS', 'ArrowDown', 'Space'));
    let steer = axis(down('KeyA', 'ArrowLeft'), down('KeyD', 'ArrowRight'));
    const [finger] = fingers.values();
    if (finger) {
      throttle = 1;
      steer = -clamp((finger.x - finger.startX) / Math.min(160, innerWidth * 0.3), -1, 1);
      if (finger.startY - finger.y > HURRY_UP) state.hurry = true;
    }
    if (pad) {
      steer ||= -dead(pad.axes[0]);
      throttle ||= (pad.buttons[7]?.value || 0) - (pad.buttons[6]?.value || 0) || -dead(pad.axes[1]);
    }
    state.throttle = throttle;
    state.steer = steer;
    state.gallop = state.hurry;
    lookBack(dt, throttle > 0);
    return throttle || steer;
  }

  /** The head turns ahead again after a while without looking around. */
  function lookBack(dt, going) {
    if (state.draw) lookIdle = 0;
    lookIdle += dt;
    if (!mouse && !fingers.size && lookIdle > 1.6 && going) {
      const k = Math.exp(-dt * 1.6);
      state.lookX *= k;
      state.lookY *= k;
    }
  }

  function fly(dt, pad) {
    const { fly: out } = state,
      [finger] = fingers.values(),
      touring = state.mode === 'tour';
    out.steer = axis(down('KeyA', 'ArrowLeft'), down('KeyD', 'ArrowRight'));
    out.climb = axis(down('ArrowUp'), down('ArrowDown'));
    out.lift = axis(down('Space'), down('KeyC'));
    out.faster = down('KeyW');
    out.slower = down('KeyS');
    out.rush = state.hurry;
    if (pad) {
      out.steer ||= -dead(pad.axes[0]);
      out.climb ||= -dead(pad.axes[1]);
      out.lift ||= (pad.buttons[7]?.value || 0) - (pad.buttons[6]?.value || 0);
      out.faster ||= !!pad.buttons[5]?.pressed;
      out.slower ||= !!pad.buttons[4]?.pressed;
    }
    out.taken = !!(out.steer || out.climb || out.lift || out.faster || out.slower || out.rush);
    lookBack(dt, true);
    state.thumb = null;
    if (touring) return out.taken;
    if (finger) {
      const x = clamp((finger.x - finger.startX) / AIR_STICK, -1, 1),
        y = clamp((finger.y - finger.startY) / AIR_STICK, -1, 1);
      out.steer ||= -x * Math.abs(x) ** 0.4;
      out.climb ||= -y * Math.abs(y) ** 0.4;
      state.thumb = { x: finger.startX, y: finger.startY, dx: x, dy: y };
    }
    out.steer ||= -soften(aim.x);
    out.climb ||= soften(aim.y);
    return true;
  }

  function stroll(dt, pad) {
    const { walk } = state;
    walk.x = axis(down('KeyD'), down('KeyA'));
    walk.z = axis(down('KeyW', 'ArrowUp'), down('KeyS', 'ArrowDown'));
    look.x += axis(down('ArrowLeft'), down('ArrowRight')) * dt * 1.7;
    const thumb = [...fingers.values()].find((f) => f.walks);
    if (thumb) {
      walk.x = clamp((thumb.x - thumb.startX) / STICK, -1, 1);
      walk.z = -clamp((thumb.y - thumb.startY) / STICK, -1, 1);
      if (Math.hypot(thumb.x - thumb.startX, thumb.y - thumb.startY) > STICK * 1.7) state.hurry = true;
    }
    state.thumb = thumb ? { x: thumb.startX, y: thumb.startY, dx: walk.x, dy: -walk.z } : null;
    if (pad) {
      walk.x ||= dead(pad.axes[0]);
      walk.z ||= -dead(pad.axes[1]);
    }
    const length = Math.hypot(walk.x, walk.z);
    if (length > 1) {
      walk.x /= length;
      walk.z /= length;
    }
    return length;
  }

  function update(dt, paused) {
    const pad = gamepad(),
      x = dead(pad?.axes[2]),
      y = dead(pad?.axes[3]);
    if (x || y) turn(x * dt, y * dt, { x: 2.4, y: 1.7 });
    if (paused) return;
    state.hurry = down('ShiftLeft', 'ShiftRight') || !!pad?.buttons[0]?.pressed;
    state.draw = down('KeyG') || aiming || state.bow || !!pad?.buttons[5]?.pressed;
    const move = { ride, foot: stroll, air: fly, tour: fly }[state.mode];
    if (move(dt, pad)) state.any = true;
  }

  function setMode(mode) {
    if (state.mode === mode) return;
    state.mode = mode;
    Object.assign(state, { throttle: 0, steer: 0, lookX: 0, lookY: 0, thumb: null });
    look.x = look.y = state.walk.x = state.walk.z = 0;
    letGo();
    fingers.clear();
  }

  return {
    state,
    update,
    setMode,
    locked,
    /** Turns the view by a drag of so many pixels, however you travel. */
    lookBy(dx, dy) {
      if (state.mode === 'foot') turn(dx, dy, DRAG);
      else turnHead(dx, dy, DRAG);
    },
    takeLook() {
      const taken = { ...look };
      look.x = look.y = 0;
      return taken;
    },
    /** Aiming with the finger that holds the bow button. */
    aimBy(dx, dy) {
      turn(dx, dy, DRAG);
    },
    /** The mouse then looks around without a pressed button. Browsers allow it only right after a click. */
    lock() {
      canvas.requestPointerLock?.()?.catch?.(() => {});
    },
    /** A key pressed on the screen. */
    hold(code, on) {
      if (on === keys.has(code)) return;
      if (on) keys.add(code);
      else keys.delete(code);
      if (on && ACTIONS[code]) events.emit('action', ACTIONS[code]);
    },
    /** The mouse steers nowhere until it moves over the picture again. */
    rest: letGo,
    unlock() {
      if (locked()) document.exitPointerLock();
    },
  };
}

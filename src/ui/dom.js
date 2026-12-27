/** h('button.save', { onclick }, 'Save') makes an element. */
export function h(selector, props = {}, ...children) {
  const [tag, ...classes] = selector.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [key, value] of Object.entries(props)) {
    if (key in el && key !== 'list' && key !== 'form') el[key] = value;
    else el.setAttribute(key, value);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined));
  return el;
}

/** Tab goes round inside a panel instead of into what lies behind it. */
export function keepFocusInside(panel) {
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const all = [...panel.querySelectorAll('button, input, a, summary')],
      first = all[0],
      last = all.at(-1);
    if (e.shiftKey && document.activeElement === first) {
      last.focus();
      e.preventDefault();
    }
    if (!e.shiftKey && document.activeElement === last) {
      first.focus();
      e.preventDefault();
    }
  });
}

/** Restarts the CSS transition of a caption by toggling its class. */
export const show = (el, on) => {
  el.classList.toggle('shown', on);
  el.setAttribute('aria-hidden', String(!on));
};

/** localStorage that never throws. */
export const store = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(`samarkand.${key}`)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  /** False if it could not be kept: in some private windows, or because the storage is full. */
  set(key, value) {
    try {
      localStorage.setItem(`samarkand.${key}`, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
};

export const calm = matchMedia('(prefers-reduced-motion: reduce)');

import { h } from './dom.js';
import { text } from './text.js';

const RATIOS = { '16:9': 16 / 9, '1:1': 1, '9:16': 9 / 16 };
const LONG_SIDE = 3840; // no canvas larger than this while saving
const SETTLE = 16; // frames the anti-aliasing needs after a change of size

/** Photo mode: a clean frame, three shapes, one button. */
export function createPhoto(ctx, { onClose }) {
  const frame = h('div.frame');
  const status = h('p.photo-status', { role: 'status' });
  const save = h('button.tile-button', { type: 'button', onclick: capture });
  const done = h('button.link', { type: 'button', onclick: close });
  const shapes = h('div.row', { role: 'radiogroup' });
  const bar = h('div.photo-bar', {}, shapes, save, done, status);
  const element = h('section.photo', { hidden: true }, frame, bar);
  let open = false,
    ratio = innerWidth < innerHeight ? '9:16' : '16:9',
    box = null,
    settle = -1;

  function place() {
    const room = innerHeight - bar.offsetHeight - 24,
      side = 16;
    const width = Math.min(innerWidth - side * 2, (room - side) * RATIOS[ratio]),
      height = width / RATIOS[ratio];
    box = { x: (innerWidth - width) / 2, y: side + (room - side - height) / 2, width, height };
    Object.assign(frame.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${width}px`, height: `${height}px` });
  }
  function translate() {
    shapes.ariaLabel = text('ratio');
    const pick = (r) => () => {
      ratio = r;
      place();
    };
    const shape = (r) =>
      h('label.choice', {}, h('input', { type: 'radio', name: 'ratio', checked: r === ratio, onchange: pick(r) }), h('span', {}, r));
    shapes.replaceChildren(...Object.keys(RATIOS).map(shape));
    save.textContent = text('save');
    done.textContent = text('done');
    status.textContent = text('photoHint');
  }

  function capture() {
    if (settle >= 0) return;
    status.textContent = text('saving');
    save.disabled = true;
    ctx.renderer.setPixelRatio(Math.max(ctx.picture.density, Math.min(3, LONG_SIDE / Math.max(innerWidth, innerHeight))));
    settle = SETTLE;
  }

  async function grab() {
    const source = ctx.renderer.domElement,
      k = source.width / innerWidth;
    const out = h('canvas');
    out.width = Math.round(box.width * k);
    out.height = Math.round(box.height * k);
    const g = out.getContext('2d');
    // this copy has to happen before the browser hands the frame to the screen
    g.drawImage(source, box.x * k, box.y * k, box.width * k, box.height * k, 0, 0, out.width, out.height);
    ctx.renderer.setPixelRatio(ctx.picture.density);
    caption(g, out.width, out.height);
    const blob = await new Promise((done) => out.toBlob(done, 'image/png'));
    save.disabled = false;
    status.textContent = text(blob ? 'saved' : 'photoFailed');
    if (!blob) return;
    const link = h('a', { href: URL.createObjectURL(blob), download: 'samarkand-1420.png' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }

  function caption(g, w, hgt) {
    const size = Math.round(Math.min(w, hgt) * 0.026),
      pad = size * 1.5;
    const { x, z } = ctx.player.position;
    const site = /^(localhost|127\.|\[|$)/.test(location.host) ? '' : location.host;
    const shade = g.createLinearGradient(0, hgt - size * 5, 0, hgt);
    shade.addColorStop(0, 'rgba(8,14,34,0)');
    shade.addColorStop(1, 'rgba(8,14,34,.5)');
    g.fillStyle = shade;
    g.fillRect(0, hgt - size * 5, w, size * 5);
    g.fillStyle = '#eef2ec';
    g.textBaseline = 'alphabetic';
    g.font = `${size}px ${getComputedStyle(element).fontFamily}`;
    g.fillText(`${text(ctx.place.nameAt(x, z))}. ${text('title')}`, pad, hgt - pad);
    g.textAlign = 'right';
    g.fillText(site, w - pad, hgt - pad);
  }

  // looking around works here by touch too, where a finger on the scene normally means "ride"
  let drag = null;
  element.addEventListener('pointerdown', (e) => {
    if (!bar.contains(e.target)) {
      drag = e;
      element.setPointerCapture(e.pointerId);
    }
  });
  element.addEventListener('pointermove', (e) => {
    if (!drag) return;
    ctx.input.lookBy(e.clientX - drag.clientX, e.clientY - drag.clientY);
    drag = e;
  });
  for (const type of ['pointerup', 'pointercancel'])
    element.addEventListener(type, () => {
      drag = null;
    });

  function show() {
    if (open) return;
    open = true;
    element.hidden = false;
    translate();
    place();
  }
  function close() {
    if (!open) return;
    open = false;
    element.hidden = true;
    document.activeElement?.blur?.();
    onClose();
  }
  addEventListener('resize', () => open && place());

  return {
    element,
    show,
    close,
    translate: () => open && translate(),
    /** Called before the frame is drawn, so a microtask runs right after it. */
    beforeRender() {
      if (settle >= 0 && settle-- === 0) queueMicrotask(grab);
    },
    get open() {
      return open;
    },
  };
}

import { page } from '../core/params.js';
import { h } from './dom.js';
import { text } from './text.js';
import { currentOpening } from './opening/index.js';

/**
 * The last thing on the page when it cannot go on: files did not arrive (`lost`), the graphics chip has stopped drawing
 * (`stopped`), or neither WebGPU nor WebGL 2 can start. Needs nothing from the engine.
 */
export function showFailed({ lost = false, stopped = false } = {}) {
  // whatever goes wrong afterwards is a result of the first fault
  if (document.body.dataset.failed) return;
  const [title, words] = stopped ? ['stoppedTitle', 'stoppedText'] : lost ? ['lostTitle', 'lostText'] : ['failedTitle', 'failedText'];
  document.body.dataset.failed = 'true';
  currentOpening()?.remove();
  const retry = h('button.tile-button', { type: 'button', onclick: () => page.location.reload() }, text('retry'));
  const message = h('section.failed', { role: 'alert' }, h('h1', {}, text(title)), h('p', {}, text(words)), retry);
  document.getElementById('ui').replaceChildren(message);
}

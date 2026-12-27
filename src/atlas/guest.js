import { h } from '../ui/dom.js';
import { getLanguage, onLanguage } from '../ui/text.js';
import { setAtlas } from './current.js';

/**
 * On the tour every place is a page inside the page of the tour, so that the map can go on flying while one place is taken
 * down and the next one is built. This is the place's side of it; the other one is tour.js.
 */
export function beginGuest() {
  const { host } = window.frameElement,
    ui = document.getElementById('ui');
  let on = null;
  document.head.append(h('base', { target: '_top' }));
  onLanguage(() => host.speak(getLanguage()));
  new MutationObserver(() => host.quiet(ui.classList.contains('quiet'))).observe(ui, { attributeFilter: ['class'] });
  /** Sound and words go before the picture does. */
  function hush() {
    on.ctx.events.emit('clouds');
    ui.animate({ opacity: 0 }, { duration: 900, fill: 'forwards' });
  }
  setAtlas({
    /** handlers: { ctx, wake(), onRide() } */
    attach(handlers) {
      on = handlers;
    },
    setProgress() {},
    setReady: () => host.arrive({ ...on, hush }),
    translate() {},
    remove: () => host.lost(),
  });
}

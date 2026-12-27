import { store } from '../ui/dom.js';

const listeners = new Set(),
  setting = store.get('sound', { level: 0.8, muted: false });

/** How loud the visitor wants everything. Remembered from visit to visit, and shared by the map, the places and the menu. */
export const volume = {
  get level() {
    return setting.level;
  },
  get muted() {
    return setting.muted;
  },
  /** What the ear should get: small steps of the slider sound alike all the way. */
  get gain() {
    return setting.muted ? 0 : setting.level ** 1.7 * 1.6;
  },
  set(level, muted = level === 0) {
    if (level > 0) setting.level = level;
    setting.muted = muted;
    store.set('sound', setting);
    listeners.forEach((tell) => tell());
  },
  onChange(tell) {
    listeners.add(tell);
    return () => listeners.delete(tell);
  },
};
// on the tour the place in the frame and the page around it are turned down together
addEventListener('storage', ({ key }) => {
  if (!key?.endsWith('.sound')) return;
  Object.assign(setting, store.get('sound', setting));
  listeners.forEach((tell) => tell());
});

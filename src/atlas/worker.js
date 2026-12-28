import { runAtlas } from './run.js';

let atlas = null;
const early = [],
  tell = (name, data) => self.postMessage({ name, data });

/** Only what the map offers itself can be called. */
function call(name, args) {
  if (!Object.hasOwn(atlas, name)) return;
  const method = atlas[name];
  if (typeof method === 'function') method(...args);
}

self.onmessage = async ({ data }) => {
  if (data.canvas) {
    try {
      atlas = await runAtlas(data.canvas, data.options, tell);
      for (const [name, args] of early) call(name, args);
    } catch (error) {
      tell('failed', String(error?.stack || error));
    }
  } else if (atlas) call(data.call, data.args);
  else early.push([data.call, data.args]);
};

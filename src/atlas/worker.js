import { runAtlas } from './run.js';

let atlas = null;
const early = [],
  tell = (name, data) => self.postMessage({ name, data });

self.onmessage = async ({ data }) => {
  if (data.canvas) {
    try {
      atlas = await runAtlas(data.canvas, data.options, tell);
      for (const [name, args] of early) atlas[name](...args);
    } catch (error) {
      tell('failed', String(error?.stack || error));
    }
  } else if (atlas) atlas[data.call](...data.args);
  else early.push([data.call, data.args]);
};

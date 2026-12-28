import { runScene } from './run.js';

let scene = null;
self.onmessage = ({ data }) => {
  if (data.canvas) scene = runScene(data.canvas, data, (name, pace) => self.postMessage({ name, pace }));
  else if (scene && Object.hasOwn(scene, data.call)) {
    const method = scene[data.call];
    if (typeof method === 'function') method(...(data.with ?? []));
  }
};

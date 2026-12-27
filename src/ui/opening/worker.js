import { runScene } from './run.js';

let scene = null;
self.onmessage = ({ data }) => {
  if (data.canvas) scene = runScene(data.canvas, data, (name, pace) => self.postMessage({ name, pace }));
  else scene?.[data.call]?.(...(data.with ?? []));
};

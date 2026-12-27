/**
 * Starts the map on a canvas and returns { call(name, …args), stop() }. A thread of its own keeps the flight smooth while the
 * place is being built on the page's thread; browsers that cannot draw there run it on the page.
 */
export function startEngine(canvas, options, tell) {
  let atlas = null,
    waiting = [],
    stopped = false;
  if (canvas.transferControlToOffscreen && window.Worker) {
    const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { name, data } }) => tell(name, data);
    worker.onerror = (e) => tell('failed', e.message);
    const surface = canvas.transferControlToOffscreen();
    worker.postMessage({ canvas: surface, options }, [surface]);
    return { call: (name, ...args) => worker.postMessage({ call: name, args }), stop: () => worker.terminate() };
  }
  import('./run.js')
    .then(({ runAtlas }) => runAtlas(canvas, options, tell))
    .then((made) => {
      if (stopped) {
        made.stop();
        return;
      }
      atlas = made;
      for (const [name, args] of waiting) atlas[name](...args);
      waiting = [];
    })
    .catch((error) => tell('failed', String(error)));
  return {
    call: (name, ...args) => (atlas ? atlas[name](...args) : waiting.push([name, args])),
    stop() {
      stopped = true;
      atlas?.stop();
    },
  };
}

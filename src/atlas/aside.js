/** Milliseconds between two frames while a place is built under the map, which needs the graphics chip as well. */
const REST = 55;

/**
 * The first frames of a place build hundreds of shaders. Built the usual way they stop every picture in the browser for
 * seconds, the map in its own thread too. Here they are built aside instead, and whatever is not ready yet is left out of the
 * frame. Until `finish` frames come slowly, since nobody sees them. Afterwards a thing that is seen for the first time may
 * appear a moment late, but what is drawn over the whole picture is always waited for.
 */
export function buildAside(renderer) {
  const { backend } = renderer,
    pending = new Set();
  let last = -Infinity,
    done = !backend.isWebGPUBackend;
  const waits = (object) => done && !object.scene.isScene;
  if (!done) {
    const { createRenderPipeline, draw } = backend;
    backend.createRenderPipeline = (object, promises) => {
      if (waits(object)) {
        createRenderPipeline.call(backend, object, promises);
        return;
      }
      const made = promises ?? [];
      createRenderPipeline.call(backend, object, made);
      for (const promise of made) {
        pending.add(promise);
        promise.then(() => pending.delete(promise));
      }
    };
    backend.draw = (object, info) => {
      if (backend.get(object.pipeline).pipeline) draw.call(backend, object, info);
    };
  }
  return {
    get busy() {
      return pending.size > 0;
    },
    get done() {
      return done;
    },
    /** True while the next frame should wait. */
    rests(now) {
      if (done || now - last >= REST) {
        last = now;
        return false;
      }
      return true;
    },
    finish() {
      done = true;
    },
  };
}

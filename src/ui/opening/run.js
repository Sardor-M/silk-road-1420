import { createScene, PICTURES } from './scene.js';

/** Runs the scene on whatever thread this is. tell('pictured' | 'opened' | 'gone') */
export function runScene(canvas, { still, folder, size }, tell) {
  const scene = createScene(canvas, {
    still,
    onOpened: () => tell('opened', { frames, late, worst: Math.round(worst) }),
    onGone: () => {
      running = false;
      tell('gone');
    },
  });
  let running = true,
    last = performance.now(),
    frames = 0,
    late = 0,
    worst = 0;
  const next = globalThis.requestAnimationFrame ? (f) => requestAnimationFrame(f) : (f) => setTimeout(() => f(performance.now()), 16);
  const frame = (now) => {
    if (!running) return;
    const wait = now - last;
    if (++frames > 5) {
      worst = Math.max(worst, wait);
      if (wait > 34) late++;
    }
    scene.step(Math.max(0, now - last) / 1000);
    last = now;
    next(frame);
  };
  scene.resize(...size);
  next(frame);
  const load = async (name) => {
    const r = await fetch(`${folder}${name}.webp`);
    if (r.ok) scene.addPicture(name, await createImageBitmap(await r.blob()));
  };
  // a picture that fails to arrive is simply not drawn
  void Promise.allSettled(PICTURES.map(load)).then(() => tell('pictured'));
  return {
    resize: scene.resize,
    setGoal: scene.setGoal,
    setReady: scene.setReady,
    leave: scene.leave,
    stop() {
      running = false;
    },
  };
}

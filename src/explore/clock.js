/** Waiting and moving in the time of the scene, which stands still while a menu is open. */
export function createClock() {
  const running = new Set();
  const start = (task) => new Promise((done) => running.add({ ...task, t: 0, done }));

  return {
    wait: (seconds) => start({ seconds }),
    /** Calls step(share 0..1, seconds passed) every frame. */
    during: (seconds, step) => start({ seconds, step }),
    until: (test) => start({ test }),
    update(dt) {
      for (const task of [...running]) {
        task.t += dt;
        const share = task.seconds > 0 ? Math.min(1, task.t / task.seconds) : 1;
        task.step?.(share, task.t);
        if (task.test ? !task.test(task.t) : share < 1) continue;
        running.delete(task);
        task.done();
      }
    },
  };
}

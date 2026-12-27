const PER_FRAME = 1.5e6; // bytes; more would be felt as a jerk itself
const NEAR = 170; // metres around somebody who does not fly yet
const VERTEX = 1,
  INDEX = 2; // three.js: AttributeType

/**
 * three.js sends a shape to the graphics card in the frame that first shows it. At a walk that is a little now and then,
 * from the carpet it is a whole quarter at once. So everything near is sent beforehand, a little per frame.
 */
export function createAhead(ctx) {
  const { renderer, scene } = ctx,
    { backend } = renderer,
    known = renderer._attributes,
    middle = new ctx.THREE.Vector3();
  let waiting = null,
    next = 0;

  /** Whatever has not been shown yet, the nearest first. */
  function survey({ x, z }) {
    waiting = [];
    const seen = new Set();
    scene.traverse((o) => {
      const { geometry: g } = o;
      if (!o.isMesh || seen.has(g) || g.isInstancedBufferGeometry || !g.boundingSphere) return;
      seen.add(g);
      middle.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
      const far = Math.hypot(middle.x - x, middle.z - z) - g.boundingSphere.radius;
      for (const a of Object.values(g.attributes)) waiting.push({ attribute: backend.getBufferAttribute(a), type: VERTEX, far });
      if (g.index) waiting.push({ attribute: g.index, type: INDEX, far });
    });
    waiting.sort((a, b) => a.far - b.far);
    next = 0;
  }

  return {
    /** Call every frame once the place is ready. */
    send(from, flying) {
      if (!backend.isWebGPUBackend) return;
      if (!waiting) survey(from);
      for (let left = PER_FRAME; left > 0 && next < waiting.length; next++) {
        const { attribute, type, far } = waiting[next];
        if (far > NEAR && !flying) return;
        if (!attribute.array?.length || attribute.isStorageBufferAttribute || known.has(attribute)) continue;
        known.update(attribute, type);
        left -= attribute.array.byteLength;
      }
    },
  };
}

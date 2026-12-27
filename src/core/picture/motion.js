import { NodeMaterial } from 'three/webgpu';
import { Fn, isolate, positionLocal, positionPrevious, renderGroup, subBuild, time, uniform } from 'three/tsl';

const clock = { frame: -1, now: 0, before: 0 };

/** The shader clock at the last frame that was drawn. */
const timeBefore = uniform(0)
  .setGroup(renderGroup)
  .onRenderUpdate((frame) => {
    if (clock.frame !== frame.frameId) {
      clock.before = clock.frame < 0 ? frame.time : clock.now;
      clock.now = frame.time;
      clock.frame = frame.frameId;
    }
    return clock.before;
  });

/**
 * three.js knows where a vertex was a frame ago only for bones and instances. A material that moves its vertices in
 * `positionNode` would report wrong motion and smear, so the same formula runs once more with last frame's clock.
 * A material that assigns `positionPrevious` itself is left alone.
 */
export function trackVertexMotion() {
  const { setupPosition } = NodeMaterial.prototype,
    { assign } = positionPrevious;
  let assigned = false;
  positionPrevious.assign = function (...value) {
    assigned = true;
    return assign.apply(this, value);
  };

  NodeMaterial.prototype.setupPosition = function (builder) {
    const move = this.positionNode;
    if (move === null || !builder.needsPreviousData()) return setupPosition.call(this, builder);

    this.positionNode = null;
    setupPosition.call(this, builder);
    this.positionNode = move;

    // these bodies run one after the other while the shader is built, so the last one knows what the formula did
    Fn(() => {
      assigned = false;
    }, 'void')();
    positionLocal.assign(subBuild(move, 'POSITION', 'vec3'));
    Fn(() => {
      if (assigned) return;
      const before = move.overrideNodes([
        [time, timeBefore],
        [positionLocal, positionPrevious],
      ]);
      // isolated: shared parts would otherwise be taken over from the formula with the present clock
      positionPrevious.assign(isolate(subBuild(before, 'POSITION_BEFORE', 'vec3')).setParent(false));
    }, 'void')();
    return positionLocal;
  };
}

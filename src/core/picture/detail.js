import { LinearFilter, NearestFilter, TextureNode } from 'three/webgpu';
import { uniform } from 'three/tsl';

/** Added to the mip level of every picture on a surface. Negative is sharper. */
export const mipBias = uniform(0);

/**
 * The scene is drawn with fewer pixels than the screen has, so pictures would be read from a coarser level than the
 * finished frame can show. Passes with `mipBias` in their context read them as finely as the screen deserves.
 */
export function biasTextures() {
  const { setup } = TextureNode.prototype;

  TextureNode.prototype.setup = function (builder) {
    setup.call(this, builder);
    const made = builder.getNodeProperties(this),
      bias = builder.context.mipBias;
    const chosen = made.levelNode || made.biasNode || made.gradNodeX || made.compareNode || made.compareStepNode || made.gatherNode;
    if (!bias || chosen || !this.sampler || builder.shaderStage !== 'fragment') return;
    if (this.value.minFilter === NearestFilter || this.value.minFilter === LinearFilter) return; // no mips
    made.biasNode = bias;
  };
}

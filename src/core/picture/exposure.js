import * as THREE from 'three/webgpu';
import { Fn, If, context, float, log2, luminance, max, mix, passTexture, texture, uniform, vec2, vec4 } from 'three/tsl';

const COLUMNS = 12,
  ROWS = 8;
const quad = new THREE.QuadMesh();
let rendererState;

/**
 * An eye that gets used to the light. A handful of places in the picture are measured and blended into one texel that
 * lives on the graphics chip, so nothing is ever read back. `key` is the brightness the hour is meant to have.
 */
class ExposureNode extends THREE.Node {
  static get type() {
    return 'ExposureNode';
  }

  constructor(beauty, depth) {
    super('float');
    Object.assign(this, { beauty, depth });
    this.updateBeforeType = THREE.NodeUpdateType.FRAME;
    this.key = uniform(0.18);
    this.opened = uniform(1); // most the eye opens in the dark, as a factor
    this.closed = uniform(1); // least it closes to in glare
    this.base = uniform(1);
    this.blend = uniform(new THREE.Vector2(1, 1));
    const target = () => new THREE.RenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType });
    this.now = target();
    this.before = target();
    this.history = texture(this.before.texture);
    this.result = passTexture(this, this.now.texture);
    this.material = new THREE.NodeMaterial();
    this.material.name = 'Exposure';
    this.frames = 0;
  }

  getNode() {
    return this.result.sample(vec2(0.5)).r;
  }

  updateBefore({ renderer, deltaTime }) {
    rendererState = THREE.RendererUtils.resetRendererState(renderer, rendererState);
    // glare is answered faster than darkness; the first frames of a scene count at once
    if (this.frames++ < 8) this.blend.value.set(1, 1);
    else this.blend.value.set(1 - Math.exp(-deltaTime / 0.5), 1 - Math.exp(-deltaTime / 1.3));
    [this.now, this.before] = [this.before, this.now];
    this.history.value = this.before.texture;
    this.result.value = this.now.texture;
    renderer.setRenderTarget(this.now);
    quad.material = this.material;
    quad.name = 'Exposure';
    quad.render(renderer);
    THREE.RendererUtils.restoreRendererState(renderer, rendererState);
  }

  measure() {
    return Fn(() => {
      const sum = float(0).toVar(),
        weight = float(0).toVar();
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLUMNS; x++) {
          const at = vec2((x + 0.5) / COLUMNS, (y + 0.5) / ROWS);
          const middle = Math.exp(-3 * (((x + 0.5) / COLUMNS - 0.5) ** 2 + ((y + 0.5) / ROWS - 0.55) ** 2));
          // the sky counts for little: people look at the ground, the walls and each other
          const share = this.depth.sample(at).r.greaterThanEqual(1).select(0.25, 1).mul(middle).toVar();
          sum.addAssign(log2(luminance(this.beauty.sample(at).rgb).mul(this.base).max(0.0005)).mul(share));
          weight.addAssign(share);
        }
      const wanted = this.key.div(sum.div(weight).exp2()).pow(0.7).clamp(this.closed, this.opened).toVar();
      const old = max(this.history.sample(vec2(0.5)).r, 0.01).toVar(),
        rate = this.blend.y.toVar();
      If(wanted.lessThan(old), () => {
        rate.assign(this.blend.x);
      });
      return vec4(mix(old, wanted, rate), 0, 0, 1);
    })();
  }

  setup(builder) {
    this.depth.build(builder);
    this.beauty.build(builder);
    this.material.contextNode = context(builder.getSharedContext());
    this.material.fragmentNode = this.measure();
    return this.result;
  }
}

export const eye = (beauty, depth) => new ExposureNode(beauty, depth);

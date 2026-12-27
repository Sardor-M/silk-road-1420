import * as THREE from 'three/webgpu';
import { Fn, context, float, log2, luminance, mix, passTexture, textureBicubicLevel, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';

const WIDTH = 256,
  HEIGHT = 144,
  LEVEL = 3.5; // smooth over about a twentieth of the picture
const DARK = 1,
  MOST = 1.3; // stops below the average where it starts; the most it adds
const COOL = vec3(0.86, 1.0, 1.26);

const quad = new THREE.QuadMesh();
let rendererState;

/**
 * An eye sees into a dark doorway beside a bright lamp. Parts of the picture that are dark as a whole get more light, by a
 * map so blurred that the contrast of everything smaller stays as it is. `amount` 0 leaves the picture alone.
 */
class ShadeNode extends THREE.Node {
  static get type() {
    return 'ShadeNode';
  }

  constructor(beauty) {
    super('vec3');
    this.beauty = beauty;
    this.updateBeforeType = THREE.NodeUpdateType.FRAME;
    this.amount = uniform(0);
    this.target = new THREE.RenderTarget(WIDTH, HEIGHT, {
      depthBuffer: false,
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    this.target.texture.name = 'Shade';
    this.result = passTexture(this, this.target.texture);
    this.material = new THREE.NodeMaterial();
    this.material.name = 'Shade';
  }

  /** Factor for the light at this pixel, when `exposure` brings the average place to `key`. */
  lift(exposure, key) {
    const around = textureBicubicLevel(this.result.sample(uv()), float(LEVEL)).r.add(log2(exposure));
    const stops = log2(key).sub(DARK).sub(around).mul(this.amount).clamp(0, MOST).toVar();
    return stops.exp2().mul(mix(vec3(1), COOL, stops.div(MOST)));
  }

  updateBefore({ renderer }) {
    if (this.amount.value === 0) return;
    rendererState = THREE.RendererUtils.resetRendererState(renderer, rendererState);
    renderer.setRenderTarget(this.target);
    quad.material = this.material;
    quad.name = 'Shade';
    quad.render(renderer);
    THREE.RendererUtils.restoreRendererState(renderer, rendererState);
  }

  setup(builder) {
    this.beauty.build(builder);
    const corners = [
      [-0.25, -0.25],
      [0.25, -0.25],
      [-0.25, 0.25],
      [0.25, 0.25],
    ];
    this.material.contextNode = context(builder.getSharedContext());
    this.material.fragmentNode = Fn(() => {
      const read = ([x, y]) => log2(luminance(this.beauty.sample(uv().add(vec2(x / WIDTH, y / HEIGHT))).rgb).max(0.0005));
      return vec4(
        corners
          .map(read)
          .reduce((a, b) => a.add(b))
          .div(4),
        0,
        0,
        1,
      );
    })();
    return this.result;
  }
}

export const shadeLight = (beauty) => new ShadeNode(beauty);

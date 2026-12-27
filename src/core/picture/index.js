import * as THREE from 'three/webgpu';
import {
  Fn,
  context,
  float,
  mrt,
  normalView,
  output,
  packNormalToRGB,
  pass,
  sample,
  screenUV,
  texture,
  unpackRGBToNormal,
  uv,
  vec2,
  vec3,
  vec4,
  velocity,
} from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { mipBias } from './detail.js';
import { eye } from './exposure.js';
import { develop, grain, sharpen, vignette } from './grade.js';
import { shadeLight } from './shade.js';
import { upscale } from './upscale.js';

const size = new THREE.Vector2();
/** Share of the exposure each hour may gain or lose: a night must stay a night. */
const RANGE = { dawn: [0.75, 2.2], day: [0.75, 2], dusk: [0.8, 1.7], night: [0.85, 1.7] };
const KEY = { dawn: 0.2, day: 0.25, dusk: 0.17, night: 0.05 };
/** How far dark corners are brought up: beside lamps at dusk, and in a lane beside sunlit walls. */
const LIFT = { dawn: 0, day: 0.5, dusk: 0.75, night: 0 };

/** Smoke, dust and glass blend with what is behind them. With nothing to add, they leave its normal and motion as they are. */
const onSolids = (value) => Fn(({ material }) => vec4(value, 1).mul(float(material.transparent ? 0 : 1)))();

/** Reads the finished pictures of the last frame, so the scene is drawn only once. */
function contactShade(beauty, camera) {
  const normals = texture(beauty.getTexture('normal'));
  const shade = ao(
    texture(beauty.renderTarget.depthTexture),
    sample((at) => unpackRGBToNormal(normals.sample(at))),
    camera,
  );
  shade.radius.value = 1.1;
  shade.scale.value = 1.25;
  shade.useTemporalFiltering = true;
  return shade;
}
/** The shade at the place where a surface was on the screen a frame ago. */
const shadeBefore = (shade) => shade.getTextureNode().sample(screenUV.sub(velocity.xy.mul(vec2(0.5, -0.5)))).r;

/** Everything between the scene and the screen: contact shadows, upscaling, glow, exposure and colour. */
export function createPicture({ renderer, scene, camera, sky, quality, isWebGPU }) {
  const pipeline = new THREE.RenderPipeline(renderer);
  pipeline.outputColorTransform = false;
  const temporal = isWebGPU && quality.temporal;
  const beauty = pass(scene, camera),
    color = beauty.getTextureNode(),
    depth = beauty.getTextureNode('depth');

  let shade = null,
    sharp = color;
  if (temporal) {
    beauty.setMRT(mrt({ output, normal: onSolids(packNormalToRGB(normalView)), velocity: onSolids(velocity.xyz) }));
    for (const name of ['normal', 'velocity']) beauty.getMRT().setBlendMode(name, new THREE.BlendMode(THREE.MaterialBlending));
    beauty.getTexture('normal').type = THREE.UnsignedByteType;
    if (quality.ao) shade = contactShade(beauty, camera);
    beauty.contextNode = context(shade ? { mipBias, ao: shadeBefore(shade) } : { mipBias });
    sharp = upscale(color, depth, beauty.getTextureNode('velocity'), camera).getTextureNode();
  }

  const at = uv(),
    exposure = eye(color, depth);
  const corners = shadeLight(color),
    opening = exposure.base.mul(exposure.getNode()).toVar();
  const texel = vec2(1).div(vec2(sharp.size()));
  const read = (x, y) => sharp.sample(at.add(texel.mul(vec2(x, y)))).rgb;
  let light = sharpen(read, quality.sharpen);
  if (quality.bloom) light = light.add(bloom(sharp, 0.16, 0.7, 1.4).rgb);
  const seen = light.mul(opening).mul(corners.lift(opening, exposure.key)).mul(vignette(at));
  let final = vec4(develop(vec3(seen)), 1);
  if (!temporal) final = fxaa(final);
  pipeline.outputNode = vec4(final.rgb.add(grain(0.014)), 1);

  let density = renderer.getPixelRatio();
  let wanted = 1,
    scale = 0;
  /** Pixels per point of this screen. A photo that is being saved keeps its own until it is done. */
  function setDensity(next) {
    if (renderer.getPixelRatio() === density) renderer.setPixelRatio(next);
    density = next;
  }
  /** Draws the scene at this share of the screen's pixels in each direction. */
  function setScale(next) {
    wanted = next;
    apply(next);
  }
  function apply(next) {
    scale = next;
    renderer.getDrawingBufferSize(size);
    beauty.setResolutionScale(scale);
    beauty.setSize(size.width, size.height);
    if (shade) shade.resolutionScale = scale * 0.5;
    mipBias.value = temporal ? Math.max(-1, Math.log2(scale) - 0.25) : 0;
  }

  function render() {
    // the photo mode asks for more pixels than the screen has: a still deserves every one of them
    const now = renderer.getPixelRatio() > density ? 1 : wanted;
    if (now !== scale) apply(now);
    const [least, most] = RANGE[sky.time];
    exposure.key.value = KEY[sky.time];
    exposure.closed.value = least;
    exposure.opened.value = most;
    exposure.base.value = renderer.toneMappingExposure;
    corners.amount.value = LIFT[sky.time];
    pipeline.render();
  }

  return {
    render,
    setScale,
    setDensity,
    get scale() {
      return wanted;
    },
    get density() {
      return density;
    },
  };
}

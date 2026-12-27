import * as THREE from 'three/webgpu';
import {
  Fn,
  If,
  OnAfterRenderPipeline,
  OnBeforeRenderPipeline,
  context,
  convertToTexture,
  float,
  getViewPosition,
  ivec2,
  mat3,
  max,
  min,
  mix,
  passTexture,
  perspectiveDepthToViewZ,
  safeHalfFloat,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
  velocity,
} from 'three/tsl';
import { Reprojection } from 'three/addons/utils/Reprojection.js';
import { haltonSequence } from 'three/addons/math/Halton.js';

const JITTER = haltonSequence(2, 3, 32);
const LONGEST_MEMORY = 26,
  SHORTEST_MEMORY = 9; // frames blended into one pixel: standing still, moving fast
const BESIDE_MEMORY = 5;

const quad = new THREE.QuadMesh(),
  size = new THREE.Vector2(),
  shift = new THREE.Matrix4(),
  turn = new THREE.Matrix4();
let rendererState;

const toYCoCg = mat3(vec3(0.25, 0.5, -0.25), vec3(0.5, 0, 0.5), vec3(0.25, -0.5, -0.25));
const fromYCoCg = (c) => vec3(c.x.add(c.y).sub(c.z), c.x.add(c.z), c.x.sub(c.y).sub(c.z));
/** Squeezes bright values so that one glint cannot outweigh its neighbours. */
const squeeze = (c) => c.div(max(c.r, c.g, c.b).add(1));
const release = (c) => c.div(max(c.r, c.g, c.b).oneMinus().max(0.002));

/**
 * Temporal upscaling: every frame is drawn small and shifted by part of a pixel, and the frames are gathered into a
 * picture as sharp as the screen. Follows the resolve of three.js' TAAUNode and FSR 2, with three differences: history is
 * dropped by true distance, so nothing drags a ghost over what it uncovers; every pixel counts its own samples, so
 * uncovered places clear up at once; and the inner size may change from frame to frame without losing the history.
 */
class UpscaleNode extends THREE.Node {
  static get type() {
    return 'UpscaleNode';
  }

  constructor(beauty, depth, motion, camera) {
    super('vec4');
    Object.assign(this, { beauty, depth, motion, camera });
    this.updateBeforeType = THREE.NodeUpdateType.FRAME;
    const target = (name) => {
      const made = new THREE.RenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType });
      made.texture.name = `Upscale / ${name}`;
      return made;
    };
    this.now = target('A');
    this.before = target('B');
    this.history = texture(this.before.texture);
    this.result = passTexture(this, this.now.texture);
    this.material = new THREE.NodeMaterial();
    this.material.name = 'Upscale';
    this.reprojection = new Reprojection(depth, motion, camera);
    this.jitter = uniform(new THREE.Vector2());
    this.fresh = uniform(1);
    this.nearFar = uniform(new THREE.Vector2());
    /** From a place on the screen, infinitely far away, to where it was a frame ago. */
    this.skyTurn = uniform(new THREE.Matrix4());
    this.steady = new THREE.Matrix4();
    this.steadyBefore = null;
    this.frame = 0;
    this.shifted = false;
  }

  getTextureNode() {
    return this.result;
  }

  startJitter() {
    const { camera, frame, steady } = this,
      { width, height } = this.beauty.value.image;
    const x = JITTER[frame % JITTER.length][0] - 0.5,
      y = JITTER[frame % JITTER.length][1] - 0.5;
    steady.copy(camera.projectionMatrix);
    this.shifted = true;
    this.jitter.value.set(x, y);
    velocity.setProjectionMatrix(steady);

    const view = turn.extractRotation(camera.matrixWorldInverse),
      far = new THREE.Matrix4().multiplyMatrices(steady, view);
    this.skyTurn.value
      .copy(far)
      .invert()
      .premultiply(this.steadyBefore ?? far);
    this.steadyBefore = far;

    camera.projectionMatrix.premultiply(shift.makeTranslation((-2 * x) / width, (2 * y) / height, 0));
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  endJitter() {
    const { camera } = this;
    if (!this.shifted) return; // the frame that builds the pipeline ends without having begun
    this.shifted = false;
    camera.projectionMatrix.copy(this.steady);
    camera.projectionMatrixInverse.copy(this.steady).invert();
    velocity.setProjectionMatrix(null);
    this.frame++;
  }

  updateBefore({ renderer }) {
    const { width, height } = renderer.getDrawingBufferSize(size);
    rendererState = THREE.RendererUtils.resetRendererState(renderer, rendererState);
    this.fresh.value = this.now.width === width && this.now.height === height ? 0 : 1;
    this.nearFar.value.set(this.camera.near, this.camera.far);
    [this.now, this.before] = [this.before, this.now];
    this.now.setSize(width, height);
    this.before.setSize(width, height);
    this.history.value = this.before.texture;
    this.result.value = this.now.texture;

    renderer.setRenderTarget(this.now);
    quad.material = this.material;
    quad.name = 'Upscale';
    quad.render(renderer);
    this.reprojection.update(renderer);
    THREE.RendererUtils.restoreRendererState(renderer, rendererState);
  }

  /**
   * Distances to the farthest (x) and nearest (y) things around a place of the last frame, seen from here. Hands and
   * reins travel with the eye instead of standing in the world, so the greater of both readings counts.
   */
  distanceBefore(at) {
    const { previousDepthNode, previousCameraProjectionMatrixInverse, previousCameraWorldMatrix, cameraViewMatrix } = this.reprojection;
    const texel = vec2(1).div(vec2(previousDepthNode.size()));
    const read = (x, y) => previousDepthNode.sample(at.add(texel.mul(vec2(x, y)))).r;
    const corners = [read(-0.9, -0.9), read(0.9, -0.9), read(-0.9, 0.9), read(0.9, 0.9)].map((d) => d.toVar());
    const distance = (depth) => {
      const seen = getViewPosition(at, depth, previousCameraProjectionMatrixInverse);
      return min(cameraViewMatrix.mul(previousCameraWorldMatrix.mul(vec4(seen, 1))).z, seen.z).negate();
    };
    return vec2(distance(corners.reduce((a, b) => max(a, b))), distance(corners.reduce((a, b) => min(a, b))));
  }

  /** History read with a curve instead of straight lines, which would soften it a little more in every frame. */
  readHistory(at) {
    const outer = vec2(this.history.size()),
      place = at.mul(outer);
    const centre = place.sub(0.5).floor().add(0.5).toVar(),
      f = place.sub(centre).toVar();
    const w0 = f.mul(f.mul(f.mul(-0.5).add(1)).sub(0.5));
    const w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1);
    const w2 = f.mul(f.mul(f.mul(-1.5).add(2)).add(0.5));
    const w3 = f.mul(f).mul(f.mul(0.5).sub(0.5));
    const w12 = w1.add(w2).toVar();
    const p0 = centre.sub(1).div(outer).toVar(),
      p3 = centre.add(2).div(outer).toVar(),
      p12 = centre.add(w2.div(w12)).div(outer).toVar();
    const taps = [
      [vec2(p12.x, p0.y), w12.x.mul(w0.y)],
      [vec2(p0.x, p12.y), w0.x.mul(w12.y)],
      [p12, w12.x.mul(w12.y)],
      [vec2(p3.x, p12.y), w3.x.mul(w12.y)],
      [vec2(p12.x, p3.y), w12.x.mul(w3.y)],
    ];
    const sum = vec3(0).toVar(),
      weight = float(0).toVar(),
      count = float(0).toVar();
    for (const [where, w] of taps) {
      const tap = safeHalfFloat(this.history.sample(where)).toVar();
      sum.addAssign(squeeze(tap.rgb).mul(w));
      weight.addAssign(w);
      if (where === p12) count.assign(tap.a);
    }
    return { color: sum.div(weight).max(0), count };
  }

  /** Brightness of the history around a place, over about as much as `calm` blurs in the frame that was drawn now. */
  brightnessBefore(at, inner) {
    const read = (x, y) => toYCoCg.mul(squeeze(safeHalfFloat(this.history.sample(at.add(vec2(x, y).div(inner)))).rgb)).x;
    return read(-0.5, -0.5).add(read(0.5, -0.5)).add(read(-0.5, 0.5)).add(read(0.5, 0.5)).div(4);
  }

  resolve() {
    const around = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => vec2(x, y)));
    return Fn(() => {
      const at = uv(),
        outer = vec2(this.history.size());
      const inner = vec2(this.beauty.size()).toVar(),
        last = ivec2(inner).sub(1).toVar();
      const place = at.mul(inner).toVar(),
        nearest = place.sub(this.jitter.add(0.5)).round().toVar();
      const texelAt = (offset) => ivec2(nearest.add(offset)).clamp(ivec2(0), last);

      // edges follow the nearer of the two things that meet there
      const closest = float(2).toVar(),
        closestAt = ivec2(0).toVar();
      for (const offset of around) {
        const texel = texelAt(offset).toVar(),
          d = this.depth.load(texel).r.toVar();
        If(d.lessThan(closest), () => {
          closest.assign(d);
          closestAt.assign(texel);
        });
      }

      // the sky has no surface to report its motion, so it turns with the camera
      const turned = this.skyTurn.mul(vec4(at.x.mul(2).sub(1), at.y.mul(-2).add(1), 1, 1)).toVar();
      const skyBefore = turned.xy.div(turned.w).mul(vec2(0.5, -0.5)).add(0.5);
      const surfaceBefore = at.sub(this.motion.load(closestAt).xy.mul(vec2(0.5, -0.5)));
      const isSky = closest.greaterThanEqual(1),
        from = isSky.select(skyBefore, surfaceBefore).toVar();
      const speed = at.sub(from).mul(outer).length().toVar();

      const distance = perspectiveDepthToViewZ(closest, this.nearFar.x, this.nearFar.y).negate();
      const stood = this.distanceBefore(from).mul(1.04).add(0.04).toVar();
      const uncovered = isSky.select(false, distance.greaterThan(stood.x));
      // beside an edge that has just moved on, the history still holds some of its colour
      const beside = isSky.not().and(distance.greaterThan(stood.y));
      const outside = from.x.lessThan(0).or(from.y.lessThan(0)).or(from.x.greaterThan(1)).or(from.y.greaterThan(1));
      const lost = uncovered.or(outside).or(this.fresh.greaterThan(0.5));
      const old = this.readHistory(from),
        oldTone = toYCoCg.mul(old.color).toVar();
      const memory = min(mix(LONGEST_MEMORY, SHORTEST_MEMORY, smoothstep(0, 26, speed)), beside.select(BESIDE_MEMORY, LONGEST_MEMORY));

      const mean = vec3(0).toVar(),
        square = vec3(0).toVar(),
        calm = vec4(0).toVar();
      const low = vec3(9).toVar(),
        high = vec3(-9).toVar();
      const drawn = around.map((offset) => {
        const color = toYCoCg.mul(squeeze(safeHalfFloat(this.beauty.load(texelAt(offset))).rgb)).toVar();
        const away = place.sub(nearest.add(offset).add(0.5).add(this.jitter)).toVar();
        mean.addAssign(color);
        square.addAssign(color.mul(color));
        calm.addAssign(vec4(color, 1).mul(away.dot(away).mul(-1.1).exp()));
        low.assign(min(low, color));
        high.assign(max(high, color));
        return { color, away };
      });
      mean.divAssign(9);
      calm.divAssign(calm.a);
      const spread = square.div(9).sub(mean.mul(mean)).max(0).sqrt().toVar();

      // Things that travel with the eye stay in place while the light on them changes. Read finely, each pixel would follow
      // at its own pace, by how close the samples fall, and show as a weave; there all of them take the blurred reading.
      const change = calm.x.sub(this.brightnessBefore(from, inner)).abs();
      const relit = smoothstep(0.35, 1, change.div(spread.x.mul(0.5).add(calm.x.mul(0.04)).add(0.001))).toVar();
      const samples = lost.select(0, min(old.count, memory)).toVar();

      // Fine reading, as narrow as a pixel of the screen, needs many frames to fill every gap. With few frames, or when
      // things move, the reading is wider: a little softer, but without the grid it is made from.
      const fine = smoothstep(2, 14, samples)
        .mul(smoothstep(0, 24, speed).mul(0.65).oneMinus())
        .mul(relit.oneMinus())
        .toVar();
      const scale = mix(vec2(1), outer.div(inner).min(1.99), fine).toVar();
      const sum = vec3(0).toVar(),
        cover = float(0).toVar();
      for (const { color, away } of drawn) {
        const reach = away.mul(scale).toVar(),
          d2 = reach.dot(reach).toVar();
        const w = d2.oneMinus().mul(d2.mul(0.25).oneMinus().max(0).pow(3)).toVar();
        sum.addAssign(color.mul(w));
        cover.addAssign(w);
      }
      const covered = smoothstep(0.02, 0.15, cover).toVar();
      const read = mix(mean, sum.div(cover.max(0.01)).clamp(low, high), covered);
      // soft shadows and contact shade are made of noise that only disappears over several frames; until then blur it
      const current = mix(calm.rgb, read, smoothstep(0, 6, samples).mul(relit.oneMinus())).toVar();

      // something thinner than a drawn pixel is seen only in some frames: allow the history to remember it
      const thin = smoothstep(0.02, 0.2, current.x.sub(mean.x).abs().div(mean.x.add(0.02)));
      const tolerance = mix(1.25, 0.95, smoothstep(2, 30, speed)).add(thin.mul(smoothstep(12, 0, speed)).mul(0.9));
      const room = spread.mul(tolerance).add(mean.x.mul(0.01)).add(0.0001);
      const off = oldTone.sub(mean).div(room).abs(),
        worst = max(off.x, off.y, off.z).max(1);
      const kept = mean.add(oldTone.sub(mean).div(worst));

      const weight = mix(1, max(cover.mul(scale.x).mul(scale.y), 0.1), fine).toVar();
      const result = mix(kept, current, weight.div(weight.add(samples)));
      return vec4(release(fromYCoCg(result.toVar()).max(0)), samples.add(weight));
    })();
  }

  setup(builder) {
    for (const input of [this.depth, this.motion, this.beauty]) input.build(builder);
    if (!builder.context.renderPipelineState.viewOffsetOwner) {
      builder.context.renderPipelineState.viewOffsetOwner = this;
      OnBeforeRenderPipeline(() => this.startJitter());
      OnAfterRenderPipeline(() => this.endJitter());
    }
    this.material.contextNode = context(builder.getSharedContext());
    this.material.fragmentNode = this.resolve();
    return this.result;
  }
}

export const upscale = (beauty, depth, motion, camera) => new UpscaleNode(convertToTexture(beauty), depth, motion, camera);

import * as THREE from 'three/webgpu';
import { hairyPart, loadAnimals } from './library.js';
import { createAnimalMaterial, BONE_TEXELS } from './material.js';
import { writePose } from './skeleton.js';

const MOST_BONES = 20,
  SHELLS = 9;
/** Shadow maps wider than this many metres show an animal's shadow as a speck. */
const WIDE = 100;
/** Metres, for an animal one metre tall: full skin, fur, and any skin at all. Small animals get less. */
const RANGE = { near: 26, fur: 7, seen: 160 };

/** Animals just outside the picture still throw their shadows into it; the margin grows up to this distance in metres. */
const BESIDE = 6;

/** One animal's place, joints and look. Behaviours change these numbers every frame. */
class Animal {
  constructor(kind, skeleton, row, { x = 0, y = 0, z = 0, heading = 0, scale = 1, bright = 1, warmth = 0.5 }) {
    Object.assign(this, { kind, skeleton, row, x, y, z, heading, scale, bright, warmth, pitch: 0, roll: 0, shown: true });
    this.angles = new Float32Array(skeleton.count * 3);
    this.sizes = new Float32Array(skeleton.count * 3).fill(1);
  }

  /** Turns a joint: x nods, y looks left (+), z leans. */
  turn(bone, x, y = 0, z = 0) {
    const i = this.skeleton.index[bone] * 3;
    this.angles[i] = x;
    this.angles[i + 1] = y;
    this.angles[i + 2] = z;
  }

  size(bone, x, y = x, z = x) {
    const i = this.skeleton.index[bone] * 3;
    this.sizes[i] = x;
    this.sizes[i + 1] = y;
    this.sizes[i + 2] = z;
  }
}

/** Copies of one model. A `shade` is drawn into the shadow maps only. */
class Skin {
  constructor(geometry, material, most, shade = false) {
    const g = new THREE.InstancedBufferGeometry();
    for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a);
    g.setIndex(geometry.index);
    this.who = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('who', this.who);
    g.instanceCount = 0;
    this.object = new THREE.Mesh(g, material);
    this.object.onBeforeShadow = (renderer, object, camera, { left, right }) => {
      g.instanceCount = right - left > WIDE ? 0 : this.used;
    };
    this.object.onAfterShadow = () => {
      g.instanceCount = 0;
    };
    this.object.frustumCulled = false;
    this.object.receiveShadow = true;
    this.object.castShadow = shade;
    this.shade = shade;
    this.used = 0;
  }

  add(row, bright, warmth, layer = 0) {
    this.who.array.set([row, bright, warmth, layer], this.used++ * 4);
  }

  clear() {
    this.used = 0;
  }

  show() {
    this.object.geometry.instanceCount = this.shade ? 0 : this.used;
    this.object.visible = this.used > 0;
    this.who.needsUpdate = this.used > 0;
  }
}

/** Draws all animals of a place from one picture of bones. */
export async function createZoo({ tiles, detail, light, haze, most = 160 }) {
  const read = await loadAnimals(),
    width = MOST_BONES * BONE_TEXELS;
  const data = new Float32Array(width * 4 * most * 2);
  const pose = new THREE.DataTexture(data, width, most * 2, THREE.RGBAFormat, THREE.FloatType);
  const options = { pose, most, tiles, light, haze };
  const skin = createAnimalMaterial(options);
  const fur = detail > 1 ? createAnimalMaterial({ ...options, fur: true }) : null;
  const view = new THREE.Frustum(),
    matrix = new THREE.Matrix4(),
    ball = new THREE.Sphere();
  const group = new THREE.Group(),
    kinds = new Map(),
    animals = [],
    half = data.length / 2;
  group.name = 'animals';

  function kindOf(name) {
    if (!kinds.has(name)) {
      const model = read(name),
        { skeleton } = model;
      model.near.computeBoundingBox();
      const tall = model.near.boundingBox.max.y,
        furry = fur && skeleton.beast && name !== 'lizard';
      const k = {
        skeleton,
        tall,
        near: new Skin(model.near, skin, most),
        far: new Skin(model.far, skin, most),
        shade: new Skin(model.far, skin, most, true),
        fur: furry ? new Skin(hairyPart(model.near), fur, SHELLS * 5) : null,
      };
      k.skins = [k.near, k.far, k.shade, k.fur].filter(Boolean);
      for (const s of k.skins) group.add(s.object);
      kinds.set(name, k);
    }
    return kinds.get(name);
  }

  return {
    object: group,
    animals,
    add(name, options) {
      if (animals.length >= most) throw new Error(`more than ${most} animals`);
      const { skeleton, tall } = kindOf(name),
        a = new Animal(name, skeleton, animals.length, options);
      a.tall = tall * a.scale;
      animals.push(a);
      return a;
    },
    /** Where a joint was drawn: turns the resting model's space into the world. */
    joint(a, bone, out) {
      const at = a.row * width * 4 + a.skeleton.index[bone] * 12;
      return out.set(...data.subarray(at, at + 12), 0, 0, 0, 1);
    },
    /** Sends the joints of this frame, and keeps the last ones for the motion of the picture. */
    draw(camera) {
      const eye = camera.position;
      view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
      data.copyWithin(half, 0, half);
      for (const k of kinds.values()) for (const s of k.skins) s.clear();
      for (const a of animals) {
        const k = kinds.get(a.kind);
        const away = Math.hypot(a.x - eye.x, a.y - eye.y, a.z - eye.z);
        const unit = Math.max(0.35, Math.sqrt(a.tall)) * (0.5 + detail * 0.25);
        ball.center.set(a.x, a.y + a.tall / 2, a.z);
        ball.radius = a.tall * 1.5 + Math.min(away, BESIDE) * 0.5;
        if (!a.shown || away > RANGE.seen * unit || !view.intersectsSphere(ball)) {
          a.drawn = false;
          continue;
        }
        const at = a.row * width * 4;
        writePose(data, at, a.skeleton, a);
        // without a last frame of its own, an animal that comes into view would smear across the picture
        if (!a.drawn) data.copyWithin(half + at, at, at + width * 4);
        a.drawn = true;
        const close = away < RANGE.near * unit;
        (close ? k.near : k.far).add(a.row, a.bright, a.warmth);
        k.shade.add(a.row, a.bright, a.warmth);
        if (k.fur && away < RANGE.fur * unit && k.fur.used < SHELLS * 5) {
          // with distance the coat sinks into the skin, so that it never ends at once
          const thick = Math.min(1, 4 * (1 - away / (RANGE.fur * unit)));
          // from the outside in: what the outer hair hides need not be lit
          for (let i = SHELLS; i > 0; i--) k.fur.add(a.row, a.bright, a.warmth, (i / SHELLS) * thick);
        }
      }
      for (const k of kinds.values()) for (const s of k.skins) s.show();
      pose.needsUpdate = true;
    },
  };
}

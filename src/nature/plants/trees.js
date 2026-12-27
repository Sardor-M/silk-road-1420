import * as THREE from 'three/webgpu';
import { random } from '../../world/landscape/noise.js';
import { TREES } from './kinds.js';
import { FAR, PAIRS, SHADE, THIN, share } from './detail.js';
import { growTree } from './grow.js';
import { Copies } from './copies.js';
import { joinShapes } from './shape.js';

/** From near to far, the share of its detail up to which a tree goes into each group of copies. */
const STEPS = [1, FAR, 0.2, 0.08, 0.03];
/** Below this share so few pieces are left that one draw call for all shapes of a kind is cheaper than fewer triangles. */
const TOGETHER = 0.05;
/** Trees outside the picture still throw their shadows into it. */
const SHADOW_REACH = 55;
/** Beyond this the shadow of a tree is lost in the haze. */
const SHADOW_END = 120;
/** Shadow maps wider than this many metres get only the largest pieces. */
const WIDE = 100;
const grown = new Map();

/** The shapes of a kind: `near` and `far` one by one, `joined` with every far shape in one geometry. */
const shapesOf = (name, variants) => {
  const key = `${name}-${variants}`;
  if (!grown.has(key)) {
    const kind = TREES[name],
      seed = 100 + name.length * 7;
    const all = Array.from({ length: variants }, (_, i) => growTree({ ...kind, ...kind.forms[i % kind.forms.length] }, seed + i * 37));
    const near = all.map((shape) => shape.near),
      far = all.map((shape) => shape.far);
    grown.set(key, { near, far, joined: joinShapes(far) });
  }
  return grown.get(key);
};

/** The rank up to which pieces can show in a tree with this share of its detail. */
const lastRank = (part) => {
  if (part > FAR) return part;
  const second = Math.min(1, Math.max(0, (part - PAIRS[1]) / (PAIRS[0] - PAIRS[1])));
  return (FAR * (Math.min(1, part / THIN) + second)) / 2;
};

/**
 * All trees of a place. list: { kind, x, z, y, height?, turn?, variant?, tint? } where tint runs from
 * -1 (dark, cool) to 1 (yellowing). Every species has three shapes, and the plant material
 * bends, colours and thins each tree in its own way.
 */
export function createTrees(list, { material, reach, variants = 3 }) {
  const r = random(77),
    group = new THREE.Group(),
    stands = new Map();
  group.name = 'trees';
  for (const t of list) {
    const kind = TREES[t.kind],
      form = (t.variant ?? Math.floor(r() * variants)) % variants;
    if (!stands.has(t.kind)) stands.set(t.kind, { trees: [] });
    const height = t.height ?? kind.height * r.range(0.85, 1.15),
      scale = height / kind.height;
    stands
      .get(t.kind)
      .trees.push({ x: t.x, y: t.y ?? 0, z: t.z, turn: t.turn ?? r() * 6.283, scale, height, tint: t.tint ?? r.range(-0.4, 0.5), form });
  }
  // what a flying carpet has to go round
  group.userData.crowns = [...stands].flatMap(([name, { trees }]) =>
    trees.map(({ x, y, z, scale, height }) => {
      const [wide, low, high] = TREES[name].crown;
      return { x, y, z, wide: wide * scale, low: low * height, high: high * height };
    }),
  );
  for (const [name, stand] of stands) {
    const { near, far, joined } = shapesOf(name, variants),
      { upTo } = joined.userData;
    const copiesOf = (shape, castShadow) => {
      const copies = new Copies(shape, material, stand.trees.length);
      copies.object.castShadow = castShadow;
      group.add(copies.object);
      return copies;
    };
    // steps[step][form]
    stand.steps = STEPS.map((most) => {
      if (most < TOGETHER) return new Array(variants).fill(copiesOf(joined, false));
      return (most > FAR ? near : far).map((shape) => copiesOf(shape, false));
    });
    stand.all = [...new Set(stand.steps.flat())];
    stand.shade = copiesOf(joined, true);
    const light = upTo(FAR * SHADE),
      faint = upTo((FAR * SHADE) / 2);
    stand.shadow = (size) => (size < WIDE ? light : faint);
  }

  const view = new THREE.Frustum(),
    matrix = new THREE.Matrix4(),
    ball = new THREE.Sphere();
  return {
    object: group,
    /** Set to false while the whole group is out of sight behind something large. */
    shown: true,
    /** Share of the leaves to draw, 0..1, for bare or mostly hidden trees. Change it slowly. */
    fullness: 1,
    /** Trunks, for the rider's collisions. */
    colliders: list.map((t) => ({
      type: 'circle',
      x: t.x,
      z: t.z,
      r: ((TREES[t.kind].girth * (t.height ?? TREES[t.kind].height)) / TREES[t.kind].height) * 1.4,
    })),
    update(camera) {
      group.visible = this.shown;
      if (!this.shown) return;
      view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
      const eye = camera.position;
      for (const { steps, all, trees, shade, shadow } of stands.values()) {
        shade.clear();
        for (const copies of all) copies.clear();
        for (const t of trees) t.away = Math.hypot(eye.x - t.x, eye.y - t.y - t.height / 2, eye.z - t.z);
        trees.sort((a, b) => a.away - b.away);
        for (const t of trees) {
          const { away } = t;
          ball.center.set(t.x, t.y + t.height / 2, t.z);
          ball.radius = t.height * 0.75;
          const seen = view.intersectsSphere(ball);
          if (away > SHADOW_REACH && !seen) continue;
          const part = share(t.height, away, reach),
            step = Math.max(
              0,
              STEPS.findLastIndex((most) => part <= most),
            );
          // more than one says to the material that this is a tree
          const copy = [t.x, t.y, t.z, t.turn, t.scale, t.height, t.tint, 1 + Math.max(0.01, this.fullness), away];
          if (away < SHADOW_END) shade.add(...copy, t.form);
          if (!seen) continue;
          const copies = steps[step][t.form];
          // the nearest tree comes first and needs the most pieces
          if (!copies.used) copies.last = lastRank(part);
          copies.add(...copy, STEPS[step] < TOGETHER ? t.form : 0);
        }
        shade.show(Infinity, shadow, 0);
        for (const copies of all) copies.show(copies.used ? copies.shape.userData.upTo(copies.last) : 0);
      }
    },
  };
}

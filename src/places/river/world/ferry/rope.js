import * as THREE from 'three/webgpu';
import { Fn, attribute, float, mix, positionGeometry, uniform, vec3 } from 'three/tsl';
import { LAYOUT } from '../../layout.js';
import { tube } from '../../../../world/bazaar/kit/shapes.js';
import { ROPE } from './fittings.js';

const { ferry: F } = LAYOUT,
  PARTS = 150,
  FORK = F.length / 2 - 0.35,
  ASIDE = 0.35,
  SAG = 0.052;
/** The posts that hold the rope on each bank, and the height it is tied at. */
export const POSTS = {
  north: { x: F.north + 13.6, z: F.z + ROPE.z + ASIDE },
  south: { x: F.south - 13.6, z: F.z + ROPE.z + ASIDE },
  high: 1.55,
};

/** The rope across the river: tied to a post on each bank, lifted by the ferry, hanging low between them. */
export function createRope(ctx, heightAt) {
  const boat = uniform(F.north),
    bob = uniform(0),
    x0 = POSTS.south.x,
    x1 = POSTS.north.x;
  const line = tube(
    Array.from({ length: PARTS + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / PARTS, 0, 0]),
    0.021,
    8,
  );
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(line.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(line.n, 3));
  g.setAttribute(
    'along',
    new THREE.Float32BufferAttribute(
      line.uv.filter((_, i) => i % 2),
      1,
    ),
  );
  g.setIndex(line.i);
  const [south, north] = [POSTS.south, POSTS.north].map((p) => float(heightAt(p.x, p.z) + POSTS.high));

  const p = positionGeometry,
    left = boat.sub(FORK),
    right = boat.add(FORK),
    high = bob.add(ROPE.y);
  const share = (a, b) => p.x.sub(a).div(b.sub(a).max(0.5)).clamp(0, 1);
  /** Height between two points: a parabola, deeper the longer the span. */
  const hang = (a, b, ya, yb) => {
    const t = share(a, b);
    return mix(ya, yb, t).sub(t.mul(t.oneMinus()).mul(b.sub(a).mul(SAG)));
  };
  const place = Fn(() => {
    const y = float(high).toVar(),
      z = float(0).toVar(),
      onLeft = p.x.lessThan(left),
      onRight = p.x.greaterThan(right);
    y.assign(onLeft.select(hang(float(x0), left, south, high), onRight.select(hang(right, float(x1), high, north), high)));
    z.assign(onLeft.select(share(float(x0), left).oneMinus(), onRight.select(share(right, float(x1)), 0)).mul(ASIDE));
    return vec3(p.x, p.y.add(y), p.z.add(z).add(F.z + ROPE.z));
  });
  const material = new THREE.MeshStandardNodeMaterial({ name: 'ferry rope', roughness: 0.95 });
  material.positionNode = place();
  // the lay of the strands
  const twist = attribute('along', 'float').mul(150).add(p.y.mul(120)).sin();
  material.colorNode = vec3(0.36, 0.265, 0.155).mul(twist.mul(0.22).add(0.85));
  const mesh = new THREE.Mesh(g, material);
  Object.assign(mesh, { name: 'ferry rope', frustumCulled: false, castShadow: true });
  return {
    object: mesh,
    update(state) {
      boat.value = state.x;
      bob.value = state.bob;
    },
  };
}

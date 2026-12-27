import * as THREE from 'three/webgpu';
import { empty, lathe, quad, rod, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { createWorkshop } from './workshop.js';

const IRON = { layer: 'hammered', tint: 0x9a8f84, metal: 1, rough: 1.5 },
  WOOD = { layer: 'log', tint: 0xe8c89c };
const TWINE = { layer: 'wicker', tint: 0xc8aa78 };

/** An object of its own that can be lifted: build(kit) makes it around the origin. */
function make(name, materials, build) {
  const shop = createWorkshop(() => 0, name),
    object = new THREE.Group();
  build(shop.kit(0, 0));
  object.add(...shop.meshes(materials));
  object.name = name;
  return object;
}

/** A reed cutter's sickle: a forged blade with a worn edge, let into an ash handle and bound with twine. */
export const sickle = (materials) =>
  make('sickle', materials, (k) => {
    const N = 26,
      bow = (t) => {
        const a = -0.35 + t * 2.5;
        return [0.115 - Math.cos(a) * 0.13, Math.sin(a) * 0.13 + 0.045];
      };
    const wide = (t) => 0.026 * Math.sin(Math.min(1, t * 6 + 0.25) * 1.57) * (1 - t ** 3) + 0.001,
      blade = empty();
    const point = (t, across, up) => {
      const [x, z] = bow(t),
        [ax, az] = bow(t + 0.01),
        l = Math.hypot(ax - x, az - z);
      return [x - ((az - z) / l) * across, up, z + ((ax - x) / l) * across];
    };
    for (let i = 0; i < N; i++) {
      const a = i / N,
        b = (i + 1) / N,
        uv = [a, 0, b, 0, b, 0.05, a, 0.05];
      // thick at the back, sharp in front
      quad(blade, point(a, 0, 0.0018), point(a, wide(a), 0), point(b, wide(b), 0), point(b, 0, 0.0018), uv);
      quad(blade, point(b, 0, -0.0018), point(b, wide(b), 0), point(a, wide(a), 0), point(a, 0, -0.0018), uv);
      quad(blade, point(b, 0, 0.0018), point(b, 0, -0.0018), point(a, 0, -0.0018), point(a, 0, 0.0018), uv);
    }
    k.solid(blade, IRON);
    const [x, z] = bow(0);
    k.solid(rod([x, 0, z], [x - 0.012, 0, z - 0.05], 0.004, 8), IRON);
    const grip = [
      [0, 0],
      [0.012, 0.002],
      [0.0145, 0.02],
      [0.0125, 0.06],
      [0.0145, 0.1],
      [0.016, 0.125],
      [0.011, 0.137],
      [0, 0.139],
    ];
    k.solid(lathe(grip, 20), WOOD, x - 0.01, 0, z - 0.035, [-Math.PI / 2, 0, 0.12]);
    const wrap = Array.from({ length: 85 }, (_, i) => {
      const a = i * 0.45;
      return [x - 0.0105 + Math.cos(a) * 0.0148, Math.sin(a) * 0.0148, z - 0.043 - i * 0.00024];
    });
    k.solid(tube(wrap, 0.0013, 5), TWINE);
  });

/** A netting needle of apricot wood, wound with twine, and the flat stick that sets the size of the meshes. */
export const nettingNeedle = (materials) =>
  make('netting needle', materials, (k) => {
    const half = (t) => 0.0125 * Math.min(1, (1 - t) * 4) ** 0.7;
    for (const up of [1, -1]) {
      const face = sheet(
        (u, v) => {
          const t = up > 0 ? v : 1 - v;
          return [(u - 0.5) * 2 * half(t), up * 0.0022 * (1 - Math.abs(u - 0.5) * 1.2), t * 0.19 - 0.095];
        },
        8,
        24,
        0.025,
        0.19,
      );
      k.solid(face, { layer: 'planks', tint: 0xf0b888 });
    }
    const turns = Array.from({ length: 190 }, (_, i) => {
      const a = i * 0.42,
        z = -0.075 + (i / 190) * 0.1 + 0.004 * Math.sin(i * 0.9);
      return [Math.sin(a) * 0.0075, Math.cos(a) * 0.0052, z];
    });
    k.solid(tube(turns, 0.0011, 5), TWINE);
    const loose = [
      [0.004, 0.004, 0.025],
      [0.03, 0, 0.05],
      [0.055, -0.002, 0.01],
      [0.05, -0.003, -0.05],
      [0.075, -0.003, -0.08],
    ];
    k.solid(tube(loose, 0.0011, 5), TWINE);
  });

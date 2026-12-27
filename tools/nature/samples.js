import * as THREE from 'three/webgpu';
import { TREES } from '../../src/nature/plants/kinds.js';
import { createGroundMaterial, loadGroundTextures } from '../../src/world/landscape/groundMaterial.js';
import { COVER } from '../../src/nature/plants/cover.js';

const floor = (scene) => {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
    new THREE.MeshStandardNodeMaterial({ color: 0x9c8260, roughness: 0.95 }),
  );
  m.receiveShadow = true;
  scene.add(m);
};

export const SAMPLES = {
  /** One of each tree in a row along x, and a wood behind them to judge the far steps. */
  trees({ scene }, nature) {
    floor(scene);
    const list = Object.keys(TREES).map((kind, i) => ({ kind, x: (i - 3.5) * 11, z: 0, variant: 0 }));
    for (let i = 0; i < 60; i++)
      list.push({ kind: ['elm', 'poplar', 'mulberry', 'apricot'][i % 4], x: ((i % 15) - 7) * 14, z: -40 - Math.floor(i / 15) * 45 });
    scene.add(nature.trees(list).object);
  },
  /** The three shapes of one kind side by side along x, ?kind=willow, and more of them 50 and 150 metres away. */
  shapes({ scene }, nature) {
    floor(scene);
    const kind = new URLSearchParams(location.search).get('kind') ?? 'willow',
      apart = TREES[kind].crown[0] * 2.6,
      list = [];
    for (const z of [0, -35, -135]) for (let i = 0; i < 3; i++) list.push({ kind, x: (i - 1) * apart, z, variant: i });
    scene.add(nature.trees(list).object);
  },
  /** Every kind of ground cover in its own strip, one metre apart. */
  cover({ scene }, nature) {
    floor(scene);
    const list = [];
    Object.keys(COVER).forEach((kind, i) => {
      for (let k = 0; k < 14; k++) list.push({ kind, x: (i - 7) * 1.1 + (k % 2) * 0.4, z: 2 - k * (kind === 'reeds' ? 1.5 : 0.8) });
    });
    scene.add(nature.cover(list).object);
  },
  /** Every animal standing still in a row, then living ones behind the visitor's back at z = 10. */
  async animals({ scene }, nature) {
    floor(scene);
    const birds = ['pigeon', 'sparrow', 'myna', 'hoopoe', 'hen', 'rooster', 'stork'],
      beasts = ['cat', 'dog', 'sheep', 'goat', 'donkey'];
    const still = (kind, i) => ({ kind, x: i * 0.42, z: 0, r: 0.05, count: 1, tame: true });
    const zoo = await nature.animals({
      flocks: [...birds.map(still), { kind: 'pigeon', x: 0, z: 12, r: 2, count: 14 }, { kind: 'sparrow', x: 5, z: 12, r: 1.5, count: 10 }],
      fliers: [
        { kind: 'swallow', x: 0, y: 5, z: 20, r: 9, count: 6 },
        { kind: 'stork', x: 0, y: 14, z: 30, r: 14, count: 3 },
      ],
      beasts: [
        ...beasts.map((kind, i) => ({ kind, x: -1 - i * 1.0, z: 0, heading: 0.9, doing: 'stand' })),
        { kind: 'sheep', x: -8, z: 14, r: 5, count: 8 },
        ...['graze', 'lie', 'sit'].flatMap((doing, i) =>
          ['cat', 'dog', 'sheep'].map((kind, k) => ({ kind, doing, x: 9 + k * 1.3, z: 8 + i * 1.6, heading: -0.9 })),
        ),
      ],
      lizards: [{ x: 0.5, z: 0.9, r: 0.2, count: 2 }],
      dragonflies: [{ x: 0.9, y: 0.4, z: 0.7, r: 0.3, count: 3 }],
      flies: [{ x: -4, y: 1, z: 0.5, r: 0.5, count: 20 }],
    });
    scene.add(zoo.object);
  },
  vine({ scene }, nature) {
    floor(scene);
    const roof = [
      [-3.5, -3],
      [3.5, -3],
      [3.5, 3],
      [-3.5, 3],
    ];
    scene.add(
      nature.vines([
        {
          roof,
          height: () => 2.9,
          stems: [
            [-3.4, -2, 0],
            [-3.4, 1, 0],
            [3.4, 2, 0],
          ],
        },
      ]).object,
    );
  },
  /** Ground: traffic grows to the right, drifted dust to the left, damp toward the far end. */
  async ground({ scene, sky, assets, quality }) {
    const tex = await loadGroundTextures(assets, quality.detail),
      n = 60,
      g = new THREE.PlaneGeometry(40, 40, n, n).rotateX(-Math.PI / 2);
    const p = g.attributes.position,
      zone = [],
      a = [],
      b = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      zone.push(
        Math.max(0, -x / 8),
        Math.min(1, Math.max(0, 0.4 + x / 10)),
        x > 9 && z > -2 ? 1 : 0,
        Math.min(1, Math.max(0, (-z - 1) / 7)),
      );
      a.push(x - 2.5, z, 900 + x + z / 2, 0);
      b.push(900 + x + z / 2, 0);
    }
    for (const [name, data, size] of [
      ['zone', zone, 4],
      ['trackA', a, 4],
      ['trackB', b, 2],
    ])
      g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    const mesh = new THREE.Mesh(g, createGroundMaterial(tex, sky));
    mesh.receiveShadow = true;
    scene.add(mesh);
  },
};

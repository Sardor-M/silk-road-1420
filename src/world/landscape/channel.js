import * as THREE from 'three/webgpu';
import { texture, uv, attribute, vec2, vec3, float, positionWorld, time, transformNormalToView, mix, smoothstep, bumpMap } from 'three/tsl';
import { Builder } from './builder.js';
import { CHANNEL } from './plan.js';
import { random } from './noise.js';

const BRICKS = 12,
  COURSE = 3.2 / BRICKS; // the brick texture holds 12 x 12 bricks in 3.2 m

/** The ariq: a brick-edged channel with running water and two slab bridges. */
export function createChannel(tex, mirror) {
  const { x0, x1, z0, z1, kerb, kerbTop, water, bed, bridges, bridgeTop } = CHANNEL;
  const r = random(77),
    b = new Builder();

  // one whole brick out of the texture, so that every kerb brick has its own face
  const oneBrick = (w, h) => {
    const row = Math.floor(r() * BRICKS),
      col = Math.floor(r() * (BRICKS - 1)) + (row % 2 ? 0.5 : 0),
      e = 0.06;
    const u = (col + e) / BRICKS,
      v = (row + e) / BRICKS,
      s = (1 - 2 * e) / BRICKS;
    return [u, v, u + s * Math.min(1, w / COURSE), v + s * Math.min(1, h / COURSE)];
  };
  const coursed = (w, h, z = 0) => [z / 3.2, 0, (z + w) / 3.2, h / 3.2];
  const onBridge = (z) => bridges.some((s) => Math.abs(z - s.z) < s.width / 2 + 0.05);

  for (const side of [0, 1]) {
    const outer = side ? x1 : x0,
      inner = side ? x1 - kerb : x0 + kerb;
    const lo = Math.min(outer, inner),
      hi = Math.max(outer, inner);
    for (let z = z0; z < z1; z += COURSE) {
      if (onBridge(z + COURSE / 2)) continue;
      const shade = r.range(0.74, 1.05),
        sink = r() < 0.06 ? 0.05 : r.range(0, 0.022),
        lean = r.range(-0.008, 0.008);
      b.tint = [shade, shade * r.range(0.94, 1), shade * r.range(0.88, 0.98)];
      b.box(lo + r.range(0, 0.02), bed, z + 0.006 + lean, hi - r.range(0, 0.03), kerbTop - sink, z + COURSE - 0.006 + lean, {
        face: oneBrick,
      });
    }
    // the wall below the kerb, down to the bed
    b.tint = [0.62, 0.58, 0.5];
    const x = inner + (side ? -0.004 : 0.004);
    const a = [x, bed, side ? z0 : z1],
      c = [x, bed, side ? z1 : z0];
    b.quad(...(side ? [a, c, [x, 0, z1], [x, 0, z0]] : [a, c, [x, 0, z0], [x, 0, z1]]), coursed(z1 - z0, -bed));
  }

  // bridges: long stone slabs with a trodden ramp of earth at both ends
  for (const { z, width } of bridges) {
    const count = Math.round(width / 0.8),
      step = width / count;
    for (let i = 0; i < count; i++) {
      const s = r.range(0.8, 1.0),
        a = z - width / 2 + i * step + 0.012,
        c = a + step - 0.024,
        y = bridgeTop;
      b.tint = [s, s * 0.97, s * 0.9];
      const face = (w, h) => {
          const u = r(),
            v = r();
          return [u, v, u + w / 1.4, v + h / 1.4];
        },
        info = [1, 0, 0, 0];
      b.box(x0, y - 0.15, a, x1, y, c, { face, info, bottom: true });
      b.quad([x0 - 0.35, -0.01, a], [x0 - 0.35, -0.01, c], [x0, y, c], [x0, y, a], face(step, 0.4), info);
      b.quad([x1 + 0.35, -0.01, c], [x1 + 0.35, -0.01, a], [x1, y, a], [x1, y, c], face(step, 0.4), info);
    }
  }

  // bricks and stone share one material: info.x picks the stone look
  const stone = attribute('info', 'vec4').x,
    tint = attribute('color', 'vec3');
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.86 });
  const wetLine = smoothstep(water + 0.12, water + 0.01, positionWorld.y);
  const slab = texture(tex.earthColor, uv()).rgb.mul(vec3(0.8, 0.84, 0.9));
  material.colorNode = mix(texture(tex.brickColor, uv()).rgb.mul(0.8), slab, stone).mul(tint).mul(wetLine.mul(0.55).oneMinus());
  material.normalNode = bumpMap(mix(texture(tex.brick, uv()).b, texture(tex.earth, uv()).b, stone), float(1.6));
  material.roughnessNode = mix(float(0.88), 0.35, wetLine);
  const body = new THREE.Mesh(b.geometry(), material);
  body.castShadow = body.receiveShadow = true;

  const width = x1 - x0 - 2 * kerb;
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(width, z1 - z0).rotateX(-Math.PI / 2), mirror(createWaterMaterial(tex)));
  surface.position.set((x0 + x1) / 2, water, (z0 + z1) / 2);
  surface.receiveShadow = true;

  // dark mouths where the water runs under the garden walls
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(width / 2, 20, 0, Math.PI), new THREE.MeshBasicNodeMaterial({ color: 0x070605 }));
  mouth.position.set((x0 + x1) / 2, water - 0.02, -2.86);
  const farMouth = mouth.clone();
  farMouth.position.z = 106.02;
  farMouth.rotation.y = Math.PI;

  const colliders = [];
  const cuts = [z0, ...bridges.flatMap((s) => [s.z - s.width / 2, s.z + s.width / 2]), z1];
  for (let i = 0; i < cuts.length; i += 2) {
    colliders.push({ type: 'box', x: (x0 + x1) / 2, z: (cuts[i] + cuts[i + 1]) / 2, w: 1.2, d: cuts[i + 1] - cuts[i] });
  }
  return { objects: [body, surface, mouth, farMouth], colliders };
}

/** Shallow running water: silty green, with ripples that slide along the channel and catch the sky. */
function createWaterMaterial(tex) {
  const material = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.08, ior: 1.33 });
  const p = positionWorld.xz;
  const slope = (size, speed, shift) =>
    texture(tex.earth, p.div(size).sub(vec2(shift, time.mul(speed).div(size))))
      .bias(2.6)
      .rg.sub(0.5);
  const s = slope(2.6, 0.34, 0.1)
    .add(slope(1.5, 0.52, 0.6))
    .add(slope(6.1, 0.23, 0.3).mul(1.3));
  material.normalNode = transformNormalToView(vec3(s.x.mul(0.3), 1, s.y.mul(0.2)).normalize());
  const middle = smoothstep(0.62, 0.2, p.x.sub((CHANNEL.x0 + CHANNEL.x1) / 2).abs());
  material.colorNode = mix(vec3(0.115, 0.088, 0.046), vec3(0.042, 0.043, 0.022), middle);
  return material;
}

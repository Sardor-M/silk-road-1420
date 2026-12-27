import * as THREE from 'three/webgpu';
import { Fn, max, mix, positionWorld, rotate, smoothstep, texture, vec2, vec3 } from 'three/tsl';
import { fbm, smoothstep as ease } from '../../../world/landscape/noise.js';
import { STEPPE } from './soils.js';
import { BORDER, groundOutline } from './terrain.js';

/** How the country looks from far off: the painted maps, worn by large soft stains, and open steppe where they end. */
export const landColour = (tex, [sharp, wide]) =>
  Fn(() => {
    const p = positionWorld.xz,
      slow = texture(tex.earth, rotate(p, 0.4).div(430)).b.sub(0.5).toVar(),
      patches = texture(tex.earth, rotate(p, 1.1).div(61)).b.sub(0.5).toVar(),
      grain = texture(tex.earthColor, rotate(p, 0.7).div(19)).g;
    // the wobble makes drawn lines look walked and dug
    const at = p.add(vec2(patches, slow).mul(vec2(5, 4))),
      place = ({ middle, size }) => at.sub(vec2(...middle)).div(size),
      edge = (q) => max(q.x.abs(), q.y.abs());
    const near = place(sharp),
      far = place(wide);
    const steppe = mix(vec3(...STEPPE), vec3(0.25, 0.235, 0.105), smoothstep(0, 0.12, slow));
    const oasis = mix(texture(wide.texture, far.add(0.5)).rgb, steppe, smoothstep(0.3, 0.49, edge(far).add(slow.mul(0.4))));
    const land = mix(texture(sharp.texture, near.add(0.5)).rgb, oasis, smoothstep(0.42, 0.49, edge(near)));
    return land.mul(patches.mul(0.7).add(1)).mul(slow.mul(0.5).add(1)).mul(grain.mul(1.1).add(0.72));
  })();

/** Everything beyond the near ground, out to the hills. It starts on the outline of the near ground, so no edge shows. */
export function createLand(tex, maps, haze, heightAt) {
  const outline = groundOutline(),
    rings = 34,
    row = outline.length + 1,
    position = [],
    index = [];
  for (let j = 0; j <= rings; j++)
    for (let i = 0; i < row; i++) {
      const [bx, bz] = outline[i % outline.length],
        dx = bx - BORDER.x,
        dz = bz - BORDER.z,
        l = Math.hypot(dx, dz),
        d = 6800 * (j / rings) ** 2.7,
        x = bx + (dx / l) * d,
        z = bz + (dz / l) * d;
      const near = heightAt(bx - Math.sign(dx) * 0.01, bz - Math.sign(dz) * 0.01);
      position.push(x, near * ease(30, 0, d) + ease(110, 700, d) * (3 + 7 * fbm(x / 260, z / 260, 3, 61)), z);
      if (i < row - 1 && j < rings) {
        const k = j * row + i;
        index.push(k, k + 1, k + row, k + 1, k + row + 1, k + row);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.96 });
  m.colorNode = landColour(tex, maps);
  haze.apply(m);
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

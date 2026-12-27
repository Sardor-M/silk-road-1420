import * as THREE from 'three/webgpu';
import { cutOnce, lightOnce } from '../../../nature/lit.js';
import { normalView, mix, positionGeometry, positionWorld, smoothstep, texture, vec3 } from 'three/tsl';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise2, random } from '../../../world/landscape/noise.js';

/** A juniper of height 1 as its outline shows it: a lumpy cone that spreads near the ground. */
function crown() {
  const round = new THREE.IcosahedronGeometry(1, 3);
  round.deleteAttribute('normal');
  round.deleteAttribute('uv');
  const g = mergeVertices(round),
    p = g.attributes.position,
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const t = (v.y + 1) / 2,
      lump = 1 + 0.34 * noise2(v.x * 2.1 + v.y * 1.7, v.z * 2.1 - v.y * 1.3, 7) + 0.16 * noise2(v.x * 5 + v.y * 4, v.z * 5 - v.y * 3, 8),
      wide = 0.42 * lump * (1.25 - 0.75 * t);
    p.setXYZ(i, v.x * wide, t * (0.92 + 0.12 * lump) - 0.06, v.z * wide);
  }
  g.computeVertexNormals();
  return g;
}

/** Junipers on the hills as closed crowns, for eyes that are too far away to see a leaf. */
export function createScrub(bushes, blots, light, shadeLight) {
  const m = new (cutOnce(THREE.MeshStandardNodeMaterial))({ roughness: 1 }),
    p = positionWorld;
  const tufts = texture(blots, p.xz.div(3.1).add(p.y.div(2.3))).b.toVar(),
    deep = smoothstep(-0.05, 0.6, positionGeometry.y).mul(tufts.mul(1.1).add(0.35)).toVar();
  m.colorNode = mix(vec3(0.018, 0.026, 0.012), vec3(0.07, 0.086, 0.036), tufts).mul(deep.mul(0.6).add(0.4));
  // the rim is ragged, as sprays of needles are
  m.maskNode = normalView.z.add(tufts.mul(1.5)).greaterThan(0.95);
  m.aoNode = deep.min(1).mul(light.leaves);
  m.emissiveNode = m.colorNode.mul(shadeLight(light.leaves, deep.min(1)));
  const mesh = new THREE.InstancedMesh(crown(), m, bushes.length),
    r = random(12),
    at = new THREE.Matrix4(),
    turn = new THREE.Quaternion();
  bushes.forEach(({ x, y, z, height }, i) => {
    turn.setFromEuler(new THREE.Euler(r.range(-0.12, 0.12), r() * 6.3, r.range(-0.12, 0.12)));
    const wide = height * r.range(0.8, 1.35);
    mesh.setMatrixAt(i, at.compose(new THREE.Vector3(x, y, z), turn, new THREE.Vector3(wide, height, wide)));
  });
  mesh.name = 'scrub';
  mesh.computeBoundingSphere();
  return lightOnce(mesh);
}

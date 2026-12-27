import * as THREE from 'three/webgpu';
import { exp, float, mix, mx_noise_float, smoothstep, uv, vec2, vec3 } from 'three/tsl';
import { MOON } from './heavens.js';

const DEG = Math.PI / 180,
  DISTANCE = 7000,
  /** Half the width of the disc and of its glow, in degrees. The disc is drawn twice as large as the real one. */
  DISC = 0.5,
  GLOW = 13;

/** The half moon low in the south-west. The sun has set to its right, so the right half is lit. */
export function createMoon(shown) {
  const azimuth = MOON.azimuth * DEG,
    height = MOON.elevation * DEG,
    size = 2 * DISTANCE * Math.tan(GLOW * DEG);
  const p = uv()
      .sub(0.5)
      .mul(2)
      .mul(Math.tan(GLOW * DEG) / Math.tan(DISC * DEG)),
    r = p.length();
  // the line between light and dark leans, because the ecliptic does
  const lean = -0.42,
    q = vec2(p.x.mul(Math.cos(lean)).add(p.y.mul(Math.sin(lean))), p.y.mul(Math.cos(lean)).sub(p.x.mul(Math.sin(lean))));
  const disc = smoothstep(1.03, 0.97, r),
    bulge = float(1).sub(r.mul(r)).max(0).sqrt();
  const day = smoothstep(-0.05, 0.3, q.x.add(bulge.mul(0.06))),
    seas = smoothstep(-0.15, 0.35, mx_noise_float(q.mul(2.3).add(4.1)).add(mx_noise_float(q.mul(5.7)).mul(0.4)));
  const face = mix(vec3(0.05, 0.062, 0.084), vec3(1.5, 1.42, 1.26).mul(mix(1, 0.66, seas)), day);
  const glow = exp(r.mul(-0.55))
    .mul(0.3)
    .add(exp(r.mul(-0.16)).mul(0.055))
    .mul(smoothstep(32, 16, r));

  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  material.colorNode = mix(vec3(0.62, 0.74, 0.95), face, disc);
  material.opacityNode = disc.max(glow).mul(shown);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  mesh.name = 'inn-moon';
  mesh.position.set(Math.cos(azimuth) * Math.cos(height), Math.sin(height), Math.sin(azimuth) * Math.cos(height)).multiplyScalar(DISTANCE);
  mesh.lookAt(0, 0, 0);
  mesh.frustumCulled = false;
  mesh.renderOrder = -5;
  return mesh;
}

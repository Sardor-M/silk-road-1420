import * as THREE from 'three/webgpu';
import { color, float, mix, mx_noise_float, positionLocal, smoothstep } from 'three/tsl';

/** A silk cocoon as it is held in the hand: waisted, wrinkled across, with loose floss round it. */
export function cocoon() {
  const long = 0.0185,
    wide = 0.0105,
    profile = [];
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * Math.PI,
      waist = 1 - 0.13 * Math.exp(-((Math.cos(t) / 0.35) ** 2));
    profile.push(new THREE.Vector2(Math.max(1e-5, Math.sin(t) ** 0.85 * wide * waist), -Math.cos(t) * long));
  }
  const geometry = new THREE.LatheGeometry(profile, 56),
    { position } = geometry.attributes,
    p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const a = Math.atan2(p.z, p.x),
      wrinkle = Math.sin(p.y * 5200 + 2.2 * Math.sin(a * 3)) * Math.sin(a * 5 + p.y * 900);
    p.multiplyScalar(1 + 0.012 * wrinkle);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.computeVertexNormals();
  const skin = new THREE.MeshStandardNodeMaterial();
  const web = mx_noise_float(positionLocal.mul(900)).mul(0.5).add(0.5),
    patch = mx_noise_float(positionLocal.mul(160)).mul(0.5).add(0.5);
  skin.colorNode = mix(color(0xe9dcb8), color(0xfffaf0), web.mul(0.7).add(patch.mul(0.3)));
  skin.roughnessNode = float(0.5).add(smoothstep(0.3, 0.8, web).mul(0.35));
  const group = new THREE.Group(),
    body = new THREE.Mesh(geometry, skin);
  body.castShadow = body.receiveShadow = true;
  group.add(body, floss(long, wide));
  group.rotation.set(0, 0.7, Math.PI / 2);
  group.name = 'cocoon';
  return group;
}

/** The first threads the worm spun to hang itself up, still sticking out. */
function floss(long, wide) {
  const threads = [];
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4,
      y = (((i * 0.618) % 1) - 0.5) * long * 1.9,
      r = wide * Math.sqrt(Math.max(0.1, 1 - (y / long) ** 2)),
      out = r + 0.0012 + ((i * 0.37) % 1) * 0.0026;
    const on = (turn, q, dy) => new THREE.Vector3(Math.cos(a + turn) * q, y + dy, Math.sin(a + turn) * q);
    threads.push([on(0, r * 0.98, 0), on(0.35, out, 0.002), on(0.8, out * 0.96, -0.001), on(1.2, r * 0.98, 0.003)]);
  }
  const at = [];
  for (const line of threads) {
    const points = new THREE.CatmullRomCurve3(line).getPoints(10);
    for (let i = 1; i < points.length; i++) at.push(points[i - 1], points[i]);
  }
  return new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(at),
    new THREE.LineBasicNodeMaterial({ color: 0xfff6e0, transparent: true, opacity: 0.35 }),
  );
}

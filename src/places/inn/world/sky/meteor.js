import * as THREE from 'three/webgpu';
import { uniform, uv, vec3, vec4, float, exp, smoothstep, positionLocal, mix } from 'three/tsl';
import { STARS_TO_SCENE, apply, fromAngles } from './heavens.js';

const FAR = 6900,
  RADIANT = new THREE.Vector3(...apply(STARS_TO_SCENE, fromAngles(48, 58))); // the August meteors come from Perseus

/** Now and then a meteor, somewhere in view, for less than a second. */
export function createMeteor() {
  const from = uniform(new THREE.Vector3()),
    to = uniform(new THREE.Vector3()),
    side = uniform(new THREE.Vector3()),
    head = uniform(0),
    glow = uniform(0),
    pixel = uniform(0.001);
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const s = positionLocal.x.add(0.5);
  m.positionNode = mix(from, to, s)
    .normalize()
    .mul(FAR)
    .add(
      side
        .mul(positionLocal.y)
        .mul(pixel)
        .mul(FAR * 7),
    );
  const behind = head.sub(uv().x),
    across = uv().y.sub(0.5).mul(7);
  const trail = exp(behind.mul(-7)).mul(smoothstep(0, 0.012, behind)),
    width = exp(
      across
        .mul(across)
        .mul(mix(float(2.2), 0.9, exp(behind.mul(-22))))
        .negate(),
    );
  m.colorNode = vec4(
    mix(vec3(0.55, 0.85, 0.72), vec3(1, 0.95, 0.85), exp(behind.mul(-14)))
      .mul(trail)
      .mul(width)
      .mul(glow),
    1,
  );
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 24, 1), m);
  mesh.name = 'inn-meteor';
  mesh.frustumCulled = false;
  mesh.renderOrder = -7;
  mesh.visible = false;

  const look = new THREE.Vector3(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3();
  let wait = 14,
    age = 0,
    life = 0.7,
    bright = 1;
  function launch(camera) {
    camera.getWorldDirection(look);
    a.copy(look)
      .setY(0)
      .normalize()
      .applyAxisAngle(THREE.Object3D.DEFAULT_UP, (Math.random() - 0.5) * 1.1)
      .setY(0.35 + Math.random() * 0.45)
      .normalize();
    b.copy(a)
      .addScaledVector(RADIANT, -0.16 - Math.random() * 0.16)
      .normalize(); // away from the radiant
    from.value.copy(a);
    to.value.copy(b);
    side.value.copy(a).cross(b).normalize();
    age = 0;
    life = 0.45 + Math.random() * 0.45;
    bright = 0.5 + Math.random() * 1.3;
    mesh.visible = true;
  }
  return {
    mesh,
    launch,
    setPixel: (angle) => {
      pixel.value = angle;
    },
    update(dt, camera, shown) {
      if (!mesh.visible) {
        if (shown > 0.8 && (wait -= dt) < 0) {
          wait = 22 + Math.random() * 40;
          launch(camera);
        }
        return;
      }
      age += dt / life;
      head.value = Math.min(1.02, age * 1.05);
      glow.value = bright * Math.min(1, age * 6) * Math.max(0, 1 - Math.max(0, age - 0.75) / 0.5) * shown;
      if (age > 1.25) mesh.visible = false;
    },
  };
}

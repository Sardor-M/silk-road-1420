import * as THREE from 'three/webgpu';
import { attribute, uniform, mix, vec3, dot, max, smoothstep, normalWorld, positionWorld, cameraPosition, pow } from 'three/tsl';
import { fbm } from '../../../../world/landscape/noise.js';

/** Blue foothills far ahead, where the road goes next: three ranges, each paler. The clean air after the storm shows them. */
const RANGES = [
  { far: 8800, high: 900, seed: 15, air: 0.86 },
  { far: 7200, high: 520, seed: 9, air: 0.72 },
  { far: 5600, high: 250, seed: 4, air: 0.52 },
]; // drawn in this order
const FROM = 196,
  TO = 344,
  COLS = 260,
  ROWS = 12; // degrees, as the sun's azimuth: 270 is straight ahead

export function createHills(ctx, storm) {
  const position = [],
    air = [],
    index = [],
    u = ctx.sky.uniforms,
    shown = uniform(0),
    daylight = uniform(1);
  for (const { far, high, seed, air: pale } of RANGES)
    for (let j = 0; j <= ROWS; j++)
      for (let i = 0; i <= COLS; i++) {
        const a = ((FROM + ((TO - FROM) * i) / COLS) * Math.PI) / 180,
          t = j / ROWS,
          out = far + 900 * t,
          x = Math.cos(a) * out,
          z = Math.sin(a) * out - 350;
        const range = 0.62 + 0.5 * fbm(i / 46, seed, 3, seed),
          ends = Math.sin((i / COLS) * Math.PI) ** 0.6,
          folds = 1 - Math.abs(fbm(x / 620, z / 620, 4, seed + 2));
        const k = position.length / 3;
        position.push(x, -45 + high * ends * range * t ** 1.25 * (0.55 + 0.55 * folds), z);
        air.push(pale);
        if (i < COLS && j < ROWS) index.push(k, k + 1, k + COLS + 1, k + 1, k + COLS + 2, k + COLS + 1);
      }
  const geometry = new THREE.BufferGeometry(),
    material = new THREE.MeshBasicNodeMaterial({ fog: false, side: THREE.DoubleSide, transparent: true, depthWrite: false });
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('air', new THREE.Float32BufferAttribute(air, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const light = max(dot(normalWorld, u.sunDir), 0),
    snow = smoothstep(560, 760, positionWorld.y).mul(smoothstep(0.84, 0.86, attribute('air')));
  const rock = mix(vec3(0.24, 0.17, 0.115), vec3(0.75, 0.74, 0.76), snow).mul(u.sunColor.mul(light).mul(3.2).add(u.zenith.mul(0.9)));
  const haze = vec3(0.115, 0.165, 0.255)
      .add(u.horizon.mul(0.16))
      .add(u.glow.mul(pow(max(dot(positionWorld.sub(cameraPosition).normalize(), u.sunDir), 0), 10)).mul(0.26)),
    foot = smoothstep(230, -20, positionWorld.y).mul(0.55);
  material.colorNode = mix(rock, mix(haze, u.horizon.mul(0.8), foot), attribute('air'))
    .mul(u.skyIntensity)
    .mul(daylight);
  material.opacityNode = shown;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -6; // before the storm's veil, which hides it
  return {
    object: mesh,
    update() {
      shown.value = storm.gold;
      daylight.value = 1 - 0.965 * storm.night;
      mesh.visible = storm.gold > 0.01;
    },
  };
}

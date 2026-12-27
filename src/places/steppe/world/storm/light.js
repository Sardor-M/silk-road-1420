import * as THREE from 'three/webgpu';
import { sunDirection } from '../../../../sky/index.js';
import { shelteredAt } from '../build/shelter.js';

/**
 * The hour that passes in the storm. The rider goes in under an afternoon sun and comes out into the last clean light:
 * a low golden sun ahead, long shadows, a deep washed sky. The sun moves while the dust hides it. Only the afternoon
 * changes so; dawn, dusk and night keep their own light.
 */
const LOW = sunDirection({ azimuth: 244, elevation: 13 });
// the sky stays just under the brightness at which the post step adds its glow, or a hard ring stands round the sun
const GOLD = {
    sunColor: [1.0, 0.7, 0.36],
    zenith: [0.02, 0.17, 0.56],
    horizon: [0.66, 0.54, 0.4],
    glow: [1.0, 0.54, 0.1],
    cloud: [1.05, 0.8, 0.52],
  },
  POWER = { glowPower: 0.92, cloudAmount: 0.24 };
const HAZE = [0.62, 0.47, 0.34],
  CLEAR = 0.00013,
  SUN = 15;
/** Sight at the open moments and at the thickest: 45 m and 18 m. */
const OPEN = 0.043,
  CLOSED = 0.108,
  INDOORS = 0.012,
  DARK = [0.6, 0.44, 0.32];

export function createLight(ctx, storm) {
  const { sky, scene } = ctx,
    u = sky.uniforms,
    high = new THREE.Vector3(),
    mine = new THREE.Vector3(9, 9, 9),
    lerp = THREE.MathUtils.lerp;
  let day = sky.time === 'day' ? 1 : 0,
    given = 0,
    set = -1;

  function update(dt) {
    const { values, sun } = sky,
      { closing, inside } = storm;
    day = THREE.MathUtils.clamp(day + (sky.time === 'day' ? dt : -dt) / 2, 0, 1);
    // the sky writes these only when hour or weather change; what it wrote last is the ground to stand on
    if (!u.sunDir.value.equals(mine)) high.copy(u.sunDir.value);
    if (sun.intensity !== set) given = sun.intensity;
    const turned = storm.turned * day,
      gold = storm.gold * day;

    mine.copy(high).lerp(LOW, turned).normalize();
    u.sunDir.value.copy(mine);
    sun.position.copy(sun.target.position).addScaledVector(mine, 200);
    for (const key in GOLD) u[key].value.setRGB(...values[key].map((v, i) => lerp(v, GOLD[key][i], gold)));
    for (const key in POWER) u[key].value = lerp(values[key], POWER[key], gold);
    sun.color.copy(u.sunColor.value);
    sun.intensity = set = lerp(given, SUN, gold);

    // gusts close the view in, and take light and leave red
    scene.fog.color.setRGB(
      ...values.fog.map((v, i) =>
        lerp(v * lerp(1, DARK[i], closing * (1 - 0.6 * storm.night)) * (1 - 0.62 * storm.night * inside), HAZE[i], gold),
      ),
    );
    // walls and felt keep most of the dust out
    const indoors = shelteredAt(ctx.camera.position);
    const thick = lerp(lerp(OPEN, CLOSED, closing), INDOORS, indoors);
    scene.fog.density = Math.max(ctx.carpet?.mist ?? 0, lerp(lerp(values.fogDensity, thick, inside), CLEAR, gold));
    scene.environmentIntensity = values.fill * lerp(1, 0.62, closing) * lerp(1, 0.92, gold);
  }
  return { update };
}

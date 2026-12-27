import { Fn, cameraPosition, dot, float, max, mix, positionWorld, pow, sin, smoothstep, time, uniform, vec3 } from 'three/tsl';

/** Wind and low sun, shared by everything that grows here. */
export function createPlantLight(sky) {
  const u = sky.uniforms,
    wind = uniform(0.3),
    sunStrength = uniform(1);

  /** Bending in the gusts that run across the reeds. flex: 0 at the foot, 1 at the tip. */
  const sway = Fn(([at, flex]) => {
    const long = sin(at.x.mul(0.16).add(at.z.mul(0.11)).sub(time.mul(1.15))).mul(0.6);
    const slow = sin(at.x.mul(0.05).sub(at.z.mul(0.21)).sub(time.mul(0.71))).mul(0.5);
    const shiver = sin(time.mul(3.7).add(at.x.mul(2.1)).add(at.z.mul(1.7))).mul(0.1);
    return vec3(0.78, 0, -0.55).mul(long.add(slow).add(0.55).add(shiver).mul(flex).mul(wind).mul(0.62));
  });

  /**
   * Light through leaves seen against the sun; the feet of a thicket stay dark.
   * high: 0..1 up the plant. through: how thin the leaf is. deep: metres of its own shade to step out of.
   */
  function lit(material, color, { high, through, deep, foot = float(0.55) }) {
    const look = positionWorld.sub(cameraPosition).normalize(),
      toSun = max(dot(look, u.sunDir), 0);
    // from the air one sees between the plumes, not only the lit side
    const above = smoothstep(9, 70, cameraPosition.y).mul(-0.42).add(1);
    material.colorNode = color
      .mul(vec3(0.95, 0.9, 0.8))
      .mul(mix(foot, 1.12, smoothstep(0.0, 0.55, high)))
      .mul(above);
    const glow = pow(toSun, 3).mul(0.36).add(pow(toSun, 24).mul(0.4)).add(0.006);
    material.emissiveNode = color
      .mul(vec3(1.25, 1.0, 0.55))
      .mul(u.sunColor)
      .mul(sunStrength)
      .mul(glow)
      .mul(through)
      .mul(smoothstep(0.12, 0.75, high));
    // the plumes stand clear of their neighbours' shade, as they do in a real bed
    material.receivedShadowPositionNode = positionWorld.add(u.sunDir.mul(deep)).add(vec3(0, smoothstep(0.5, 0.95, high).mul(1.3), 0));
    return material;
  }

  function update() {
    wind.value = sky.weather.wind;
    sunStrength.value = sky.values.sunIntensity;
  }
  return { sway, lit, update, sunDir: u.sunDir };
}

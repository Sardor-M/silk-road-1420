import { uniform, vec3, vec4, mix, output, positionWorld, cameraPosition, dot, max, pow, clamp, exp, float } from 'three/tsl';

/**
 * Distance haze for everything outside the square. scene.fog has one colour, which looks wrong against
 * a sunset, so far things fade into the sky's own colour in the direction they are seen (same formula as src/sky).
 */
export function createHaze(sky) {
  const u = sky.uniforms;
  const density = uniform(0.001);

  const toPoint = positionWorld.sub(cameraPosition);
  const distance = toPoint.length();
  const dir = toPoint.normalize();

  const flat = vec3(dir.x, 0, dir.z).normalize();
  const flatSun = vec3(u.sunDir.x, 0, u.sunDir.z).normalize();
  const toward = clamp(dot(flat, flatSun).mul(0.5).add(0.5), 0, 1);
  const color = u.horizon
    .add(
      u.glow.mul(u.glowPower).mul(
        pow(toward, 5)
          .mul(0.55)
          .add(pow(max(dot(dir, u.sunDir), 0), 22).mul(0.42)),
      ),
    )
    .add(vec3(0.05, 0.021, 0.028).mul(pow(toward.oneMinus(), 3)).mul(u.glowPower).mul(0.35))
    .mul(u.skyIntensity)
    .toVar();

  const fade = (strength, most) => exp(distance.mul(density).mul(strength).pow(2).negate()).oneMinus().mul(most);

  return {
    color,
    distance,
    fade,
    /** Fades a lit material into the sky. `amount` may be a node for things that need their own fade. */
    apply(material, { strength = 1, most = 0.94, amount = null } = {}) {
      material.fog = false;
      const k = amount ? float(amount) : fade(strength, most);
      material.outputNode = vec4(mix(output.rgb, color, k), output.a);
      return material;
    },
    update(scene) {
      density.value = scene.fog.density;
    },
  };
}

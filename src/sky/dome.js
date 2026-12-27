import {
  Fn,
  clamp,
  dot,
  exp,
  floor,
  fract,
  length,
  max,
  mix,
  mx_fractal_noise_float,
  mx_noise_float,
  positionWorldDirection,
  pow,
  sin,
  smoothstep,
  time,
  vec2,
  vec3,
} from 'three/tsl';

/** Colour of the sky in every direction, from the values in `u`. */
export function skyColor(u) {
  return Fn(() => {
    const d = positionWorldDirection.normalize().toVar();
    const up = d.y;
    const h = clamp(up, 0, 1);
    const col = mix(u.horizon, u.zenith, pow(h, 0.48)).toVar();

    // warm band of light around the sun, widest along the horizon
    const flatSun = vec2(u.sunDir.x, u.sunDir.z).normalize();
    const flatDir = vec2(d.x, d.z).normalize();
    const toward = clamp(dot(flatSun, flatDir).mul(0.5).add(0.5), 0, 1);
    const sunDot = max(dot(d, u.sunDir), 0);
    const band = pow(toward, 5).mul(exp(h.mul(-7.0)));
    col.addAssign(u.glow.mul(band).mul(u.glowPower).mul(0.62));
    col.addAssign(u.glow.mul(pow(sunDot, 22)).mul(u.glowPower).mul(0.55));
    // pink "belt" opposite the sun
    col.addAssign(
      vec3(0.3, 0.13, 0.17)
        .mul(pow(toward.oneMinus(), 3))
        .mul(exp(h.sub(0.14).abs().mul(-13)))
        .mul(u.glowPower)
        .mul(0.22),
    );

    // stars: one jittered point per cell
    const cell = d.mul(210).toVar();
    const id = floor(cell);
    const rnd = fract(sin(dot(id, vec3(12.9898, 78.233, 37.719))).mul(43758.5453));
    const dist = length(fract(cell).sub(0.5));
    const twinkle = sin(time.mul(rnd.mul(3).add(1)).add(rnd.mul(60)))
      .mul(0.25)
      .add(0.75);
    const star = smoothstep(0.22, 0.0, dist)
      .mul(smoothstep(0.976, 1.0, rnd))
      .mul(twinkle)
      .mul(5);
    const alongMilkyWay = smoothstep(0.35, 0.0, dot(d, vec3(0.45, 0.42, -0.79).normalize()).abs());
    const milky = alongMilkyWay.mul(mx_fractal_noise_float(d.mul(5), 4).mul(0.5).add(0.5));
    const cloudFade = smoothstep(0.02, 0.35, up);
    col.addAssign(vec3(0.85, 0.92, 1).mul(star).mul(u.stars).mul(cloudFade));
    col.addAssign(vec3(0.045, 0.052, 0.085).mul(pow(milky, 2)).mul(u.stars).mul(cloudFade));

    // high thin clouds, lit from the sun side
    const p = vec2(d.x, d.z).div(max(up, 0.045).add(0.12)).mul(1.15);
    const drift = vec2(time.mul(0.0022), time.mul(0.0011));
    const n1 = mx_fractal_noise_float(vec3(p.x.mul(0.55).add(drift.x), p.y.mul(1.7).add(drift.y), 1.7), 5);
    const n2 = mx_noise_float(vec3(p.x.mul(0.22), p.y.mul(0.28), 7.3));
    const cover = smoothstep(0.04, 0.62, n1.mul(0.75).add(n2.mul(0.5)).add(u.cloudAmount.sub(0.42))).mul(smoothstep(0.015, 0.16, up));
    const lit = u.cloud.mul(toward.mul(1.15).add(0.18)).add(u.horizon.mul(0.22));
    col.assign(mix(col, lit, cover.mul(0.72).mul(u.cloudAmount.mul(1.25))));

    // sun or moon disc
    const disc = smoothstep(0.99985, 0.99994, dot(d, u.sunDir)).mul(smoothstep(-0.005, 0.01, up));
    col.addAssign(u.sunColor.mul(disc).mul(u.disc));

    // below the horizon
    col.assign(mix(col, u.ground, smoothstep(0.0, -0.035, up)));
    // light reaching the ground is paler than the sky looks, as the eye adapts to it
    const grey = vec3(dot(col, vec3(0.2126, 0.7152, 0.0722)));
    return mix(col, grey.mul(vec3(1.0, 0.97, 0.98)), u.pale).mul(u.skyIntensity);
  })();
}

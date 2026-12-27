import * as THREE from 'three/webgpu';
import { uniform, texture, vec2, vec3, float, mix, smoothstep, positionWorld, cameraPosition, sin, time, pow, max, dot } from 'three/tsl';

/** Where the wind goes: toward the rider and a little to the south, as the storm comes out of the north-west. */
export const WIND = new THREE.Vector2(-0.34, 0.94).normalize();

/** The moving air that ground, grass and dust all read, so that one gust passes through everything. */
export function createAir(ctx, drift) {
  const dir = uniform(WIND),
    strength = uniform(0.3),
    gone = uniform(0),
    storm = uniform(0),
    cloud = uniform(1),
    clouds = uniform(new THREE.Vector2()),
    shine = uniform(0),
    sky = ctx.sky.uniforms;

  /** 0..1, gusts travelling over the ground. `level` is needed in positionNode. */
  const gust = (p, level = null) => {
    const at = p.sub(dir.mul(gone)),
      a = texture(drift, at.div(74)),
      b = texture(drift, at.div(21).add(0.3));
    return smoothstep(0.28, 0.78, (level === null ? a : a.level(level)).r.mul(0.65).add((level === null ? b : b.level(level)).g.mul(0.35)));
  };
  /** How far a plant leans at a point on the ground (x and z), up to about 1. */
  const lean = (p, seed) => {
    const g = gust(p, 0),
      shiver = sin(time.mul(strength.mul(9).add(2.2)).add(seed.mul(40)).add(p.x.add(p.y).mul(0.8)));
    return dir.mul(strength.mul(0.32).add(g.mul(strength).mul(0.75))).add(vec2(shiver.mul(0.05), shiver.mul(0.09)).mul(strength.add(0.15)));
  };
  /** Shadows of small clouds sliding over the plain: 1 in the sun. */
  const sunlit = (p = positionWorld.xz) => {
    const n = texture(drift, p.add(clouds).div(1450))
      .g.mul(0.72)
      .add(texture(drift, p.add(clouds).div(420)).r.mul(0.28));
    return mix(float(1), smoothstep(0.575, 0.525, n).mul(0.8).add(0.2), cloud);
  };
  /** Sunlight that comes through thin leaves toward an eye looking into the sun. */
  const through = (color, tip) =>
    color
      .mul(sky.sunColor)
      .mul(vec3(1.0, 0.8, 0.5))
      .mul(shine)
      .mul(pow(max(dot(positionWorld.sub(cameraPosition).normalize(), sky.sunDir), 0), 4))
      .mul(tip)
      .mul(sunlit());
  return {
    through,
    dir,
    strength,
    gone,
    storm,
    gust,
    lean,
    sunlit,
    update(dt, stormNow) {
      const w = ctx.sky.weather.wind;
      strength.value = w;
      storm.value = stormNow;
      gone.value = (gone.value + dt * (2 + w * 15)) % 23310; // the patterns repeat after this
      clouds.value.x = (clouds.value.x + dt * 5) % 60900;
      clouds.value.y = (clouds.value.y - dt * 9) % 60900;
      shine.value = ctx.sky.sun.intensity * 0.1;
      cloud.value = Math.min(1, ctx.sky.values.sunIntensity / 3) * Math.max(0, 1 - ctx.sky.weather.dust * 1.6);
    },
  };
}

/** Far things pale into the sky's own horizon. */
export const skyTone = (sky) => {
  const u = sky.uniforms;
  return u.horizon.mul(u.skyIntensity).add(u.glow.mul(u.glowPower).mul(0.05));
};

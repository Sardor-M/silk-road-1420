import * as THREE from 'three/webgpu';
import { Fn, mix, sin, smoothstep, step as stepAt, texture, texture3D, uniform, vec2, vec3, positionWorld } from 'three/tsl';

const { fromHalfFloat, toHalfFloat } = THREE.DataUtils;
const clampTo = (v, last) => Math.min(last, Math.max(0, v));
/** Metres above the wide map's zero that no cliff reaches. */
const HIGHEST = 100;
/** Share of the sunlight that lit rock throws back into the shade. */
const BOUNCE = 0.045;
/** Frames over which the shade of a new position of the sun is worked out. */
const FRAMES = 15;

/**
 * Light in the gorge. The shared sun shadow is sharp but short: a cliff 200 m away casts nothing. So the shade of the
 * whole land is worked out here once for each position of the sun, as a map of how high the shade reaches at every place.
 * It is multiplied into the sun itself, so camels, people and plants stand in it too.
 */
export function createLight(ctx, maps) {
  const { sun, uniforms } = ctx.sky,
    { wide, relief, sky } = maps,
    { nx, nz, step } = wide;
  const data = new Uint16Array(nx * nz * 4);
  // red: how high the shade reaches; green: metres to what casts it; blue: light from sunny rock; alpha: the gorge's floor
  const shadeMap = new THREE.DataTexture(data, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType);
  shadeMap.minFilter = shadeMap.magFilter = THREE.LinearFilter;
  const last = new THREE.Vector3(),
    cast = new Uint16Array(nx * nz * 2);
  let casting = null,
    risen = 1;

  /** Whether the sun reaches any part of a box. What stands wholly in shade casts no shadow of its own. */
  function anySun({ min, max }) {
    for (let z = min.z; z < max.z + step; z += step) {
      for (let x = min.x; x < max.x + step; x += step) {
        const i = Math.round((x - wide.x0) / step),
          j = Math.round((z - wide.z0) / step),
          k = j * nx + i;
        if (i < 0 || j < 0 || i >= nx || j >= nz || fromHalfFloat(data[k * 4]) < Math.min(max.y, relief[k] + 3)) return true;
      }
    }
    return false;
  }

  /** Works the shade out in parts, one for each call of next(), and shows it when all of it is ready. */
  function* castShade(dir) {
    const flat = Math.hypot(dir.x, dir.z) || 1e-4,
      dx = dir.x / flat / step,
      dz = dir.z / flat / step,
      rise = dir.y / flat;
    const far = Math.min(430, (HIGHEST + 40) / Math.max(rise, 0.05)),
      steps = [];
    for (let t = 2.6; t < far; t = t * 1.012 + 0.9) steps.push(t);
    const rows = Math.ceil(nz / FRAMES);
    for (let j = 0; j < nz; j++) {
      if (j && j % rows === 0) yield;
      for (let i = 0; i < nx; i++) {
        let top = -100,
          at = 0;
        for (const t of steps) {
          if (HIGHEST - t * rise < top) break;
          const x = i + dx * t,
            z = j + dz * t,
            a = x | 0,
            b = z | 0;
          if (a < 0 || b < 0 || a >= nx - 1 || b >= nz - 1) break;
          const u = x - a,
            v = z - b,
            k = b * nx + a;
          const here = relief[k] * (1 - u) + relief[k + 1] * u,
            next = relief[k + nx] * (1 - u) + relief[k + nx + 1] * u;
          const height = here * (1 - v) + next * v - t * rise;
          if (height > top) {
            top = height;
            at = t;
          }
        }
        const k = (j * nx + i) * 2;
        cast[k] = toHalfFloat(top);
        cast[k + 1] = toHalfFloat(at);
      }
    }
    for (let k = 0; k < nx * nz; k++) {
      data[k * 4] = cast[k * 2];
      data[k * 4 + 1] = cast[k * 2 + 1];
    }
    shadeMap.needsUpdate = true;
    light.version++;
  }

  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const a = clampTo(Math.round((wide.x0 + i * step - sky.x0) / sky.step), sky.nx - 1);
      const b = clampTo(Math.round((wide.z0 + j * step - sky.z0) / sky.step), sky.nz - 1);
      data[k * 4 + 2] = toHalfFloat(maps.layer.glow[k] / 255);
      data[k * 4 + 3] = toHalfFloat(sky.base[b * sky.nx + a]);
    }
  }
  const skyMap = Object.assign(new THREE.Data3DTexture(maps.layer.sky, sky.nx, sky.nz, sky.levels), {
    format: THREE.RedFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    unpackAlignment: 1,
    needsUpdate: true,
  });
  const onGrid = (p, g) => p.xz.sub(vec2(g.x0, g.z0)).div(g.step).add(0.5).div(vec2(g.nx, g.nz));
  /** The four values of the shade map at a point; the functions below take them where they are read already. */
  const shadeAt = (p) => texture(shadeMap, onGrid(p, wide)).level(0);

  /** 1 where the sun reaches a point past all the hills, with an edge that softens with distance. */
  const sunAt = (p, shade = shadeAt(p).toVar()) => {
    const width = shade.g.mul(0.007).add(0.22);
    // west of the map lies the open valley: there the shade of the hills slopes down with the rays
    const out = p.z.negate().add(wide.z0 + 4),
      fall = uniforms.sunDir.y.div(uniforms.sunDir.xz.length());
    const crest = sin(p.x.mul(0.0036))
      .mul(20)
      .add(sin(p.x.mul(0.0101).add(1)).mul(9))
      .add(30)
      .sub(out.mul(fall));
    const inside = smoothstep(width.negate(), width, p.y.sub(shade.r));
    return mix(inside, smoothstep(-1, 1, p.y.sub(crest).div(out.max(0).mul(0.028).add(4))), stepAt(0, out));
  };
  const floorAt = (p) => shadeAt(p).a;

  const middle = vec2(sky.x0 + ((sky.nx - 1) * sky.step) / 2, sky.z0 + ((sky.nz - 1) * sky.step) / 2);
  const halves = vec2(((sky.nx - 1) * sky.step) / 2, ((sky.nz - 1) * sky.step) / 2);
  /** Share of the open sky seen from a point, 0..1. */
  const skyAt = (p, floor = floorAt(p)) => {
    const level = p.y
      .sub(floor)
      .sub(1)
      .div(sky.rise)
      .clamp(0, sky.levels - 1);
    const seen = texture3D(skyMap, vec3(onGrid(p, sky), level.add(0.5).div(sky.levels))).level(0).r;
    // past the edge of the map the last column would be smeared over the open hills
    const past = p.xz.sub(middle).abs().sub(halves);
    return mix(seen, 0.9, smoothstep(-6, 8, past.x.max(past.y)));
  };
  const warm = uniform(new THREE.Color()),
    sunColor = uniform(new THREE.Color());
  /** Light thrown back into the shade by sunny rock near by. */
  const bounceAt = (p) => warm.mul(shadeAt(p).b);

  sun.colorNode = sunColor.mul(Fn(() => sunAt(positionWorld))());

  /** Share of the open sky at a point, for the page itself. */
  function openAt({ x, y, z }) {
    const i = clampTo(Math.round((x - sky.x0) / sky.step), sky.nx - 1),
      j = clampTo(Math.round((z - sky.z0) / sky.step), sky.nz - 1);
    const level = clampTo((y - 1 - sky.base[j * sky.nx + i]) / sky.rise, sky.levels - 1),
      low = Math.floor(level);
    const at = (l) => maps.layer.sky[(clampTo(l, sky.levels - 1) * sky.nz + j) * sky.nx + i] / 255;
    return at(low) + (at(low + 1) - at(low)) * (level - low);
  }

  function update() {
    if (last.distanceToSquared(uniforms.sunDir.value) > 1e-6) {
      last.copy(uniforms.sunDir.value);
      casting = castShade(last.clone());
    }
    // the first shade must be there at once; later the sun, dark while it turns, stays dark until its new shade is ready
    while (casting) {
      if (casting.next().done) casting = null;
      else if (light.version > 0) break;
    }
    risen = casting ? 0 : Math.min(1, risen + 0.5 / FRAMES);
    sunColor.value.copy(sun.color).multiplyScalar(sun.intensity * risen);
    // the map of reflected light was made for the dawn sun; at other hours a little of it still helps
    warm.value.copy(sunColor.value).multiplyScalar(BOUNCE * (ctx.sky.time === 'dawn' ? 1 : 0.35));
  }

  const { zenith, sunDir } = uniforms,
    openHere = skyAt(positionWorld).mul(0.9).add(0.04);
  const light = {
    /** For plants and animals of the shared kit: how much of the sky a point sees. */
    leaves: openHere,
    /** For people: the same, and the light thrown back at them. */
    at: () => vec3(openHere),
    bounceOn: () => bounceAt(positionWorld),
    /** Changes whenever the shade has been worked out again. */
    version: 0,
    anySun,
    openAt,
    shadeAt,
    sunAt,
    skyAt,
    floorAt,
    bounceAt,
    onGrid,
    update,
    sunColor,
    zenith,
    sunDir,
  };
  update();
  return light;
}

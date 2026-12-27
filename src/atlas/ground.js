import * as THREE from 'three/webgpu';
import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  clamp,
  cross,
  dot,
  exp,
  Fn,
  length,
  max,
  mix,
  normalize,
  positionGeometry,
  pow,
  reflect,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { kmPerDegree, RADIUS, toLocal } from './earth.js';
import { COUNTRY } from './areas.js';
import { inSlices, plainTexture } from './load.js';

const HAZE_HEIGHT = 8,
  HAZE = 0.0115;
const toLinear = (c) => pow(max(c, 0), 2.2);
/** The shoulder of a photographic curve, then the screen's own gamma. */
export const toScreen = Fn(([c]) => {
  const x = max(c, 0).toVar();
  return pow(x.mul(x.mul(0.22).add(1)).div(x.mul(0.82).add(1)).mul(1.42), vec3(1 / 2.2));
});

/** How much air lies between the eye and a point: thin from straight above, thick toward the horizon. */
export const airBetween = Fn(([point]) => {
  const high = max(length(cameraPosition.add(vec3(0, RADIUS, 0))).sub(RADIUS), 0.01),
    way = length(point.sub(cameraPosition));
  return way
    .mul(HAZE)
    .mul(exp(high.div(-HAZE_HEIGHT)).oneMinus())
    .div(high.div(HAZE_HEIGHT));
});

const areaUniform = (a) =>
  uniform(a ? new THREE.Vector4(a.west, a.north, a.east - a.west, a.north - a.south) : new THREE.Vector4(0, 0, 1, 1));
const setArea = (u, a) => u.value.set(a.west, a.north, a.east - a.west, a.north - a.south);

/** The pictures of one level: today, 1420, and the slopes of the land. */
export function createSheet(area) {
  // a placeholder each: slots that begin with the same texture would share one binding for good
  const slot = (...colour) => texture(plainTexture(...colour)),
    place = areaUniform(area);
  return {
    place,
    now: slot(128, 110, 80, 0),
    past: slot(128, 110, 80, 0),
    slope: slot(128, 128, 0, 255),
    move: (next) => setArea(place, next),
  };
}

/**
 * One level of the land. It blends into the level around it at its edges, shows a sharper picture in its middle if there is
 * one, and leaves a hole where a finer level lies on top.
 */
export function groundMaterial({ outer, own, inner = null, land, light, clouds, detailed }) {
  const material = new THREE.MeshBasicNodeMaterial({ fog: false, toneMapped: false });
  const base = positionGeometry,
    height = attribute('height', 'float'),
    up = normalize(base.add(vec3(0, RADIUS, 0)));
  const point = varying(base.add(up.mul(height).mul(land.relief)));
  material.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(point, 1));
  const hole = uniform(new THREE.Vector4(0, 0, -1, -1)),
    l = light.u;

  material.colorNode = Fn(() => {
    const degrees = own.place.xy.add(uv().mul(vec2(own.place.z, own.place.w.negate()))).toVar();
    const within = (place) => vec2(degrees.x.sub(place.x).div(place.z), place.y.sub(degrees.y).div(place.w));
    const inHole = within(hole),
      middle = step(0, inHole.x).mul(step(inHole.x, 1)).mul(step(0, inHole.y)).mul(step(inHole.y, 1)).mul(step(0, hole.z));
    middle.greaterThan(0.5).discard();
    const border = (p, soft) =>
      smoothstep(0, soft, p.x)
        .mul(smoothstep(0, soft, p.x.oneMinus()))
        .mul(smoothstep(0, soft, p.y))
        .mul(smoothstep(0, soft, p.y.oneMinus()));

    const rough = clouds.noise.sample(point.xz.mul(0.021)).r,
      away = length(point.xz.sub(land.centre));
    const change = smoothstep(0, 1, land.front.sub(away).div(away.mul(0.35).add(5)).add(rough.sub(0.5).mul(1.6))).toVar();
    const seen = (sheet, p) => {
      const old = sheet.past.sample(p);
      return mix(sheet.now.sample(p).rgb, old.rgb, old.a.mul(change));
    };
    const p = uv(),
      edge = border(p, 0.07),
      shown = mix(seen(outer, within(outer.place)), seen(own, p), edge).toVar();
    if (inner) {
      const q = within(inner.place),
        here = border(q, 0.1).mul(step(0, q.x)).mul(step(q.x, 1)).mul(step(0, q.y)).mul(step(q.y, 1));
      shown.assign(mix(shown, seen(inner, clamp(q, 0, 1)), here));
    }
    const albedo = toLinear(shown).toVar(),
      grey = dot(albedo, vec3(0.25, 0.6, 0.15));
    albedo.assign(
      max(mix(vec3(grey), albedo, 1.16), 0)
        .pow(1.12)
        .mul(1.12),
    );
    if (detailed) {
      const grain = clouds.noise
        .sample(point.xz.mul(0.83))
        .g.sub(0.5)
        .add(clouds.noise.sample(point.xz.mul(3.1)).g.sub(0.5))
        .mul(land.grain);
      albedo.mulAssign(grain.add(1));
    }

    // seen as a whole, the country stands out softly from its neighbours, and its salt and sand do not glare
    const abroad = land.outline.sample(within(land.outlinePlace)).r.oneMinus();
    const quiet = mix(vec3(dot(albedo, vec3(0.25, 0.6, 0.15))), albedo, 0.62).mul(vec3(0.47, 0.51, 0.61));
    const framed = mix(albedo.div(albedo.mul(0.95).add(0.86)), quiet, abroad);
    albedo.assign(mix(albedo, framed, land.framed));

    const tilt = own.slope
      .sample(p)
      .xy.sub(128 / 255)
      .mul(edge)
      .mul(land.relief)
      .mul(2.0);
    const skyward = normalize(point.add(vec3(0, RADIUS, 0))),
      east = normalize(cross(vec3(0, 0, -1), skyward)),
      north = cross(skyward, east);
    const normal = normalize(skyward.sub(east.mul(tilt.x)).sub(north.mul(tilt.y))).toVar();
    const sunny = max(dot(normal, l.sun), 0).div(max(l.sun.y, 0.16)),
      cover = clouds.shadow(point),
      open = clamp(sunny, 0, 2.1).mul(cover);
    const lit = albedo
      .mul(
        l.light
          .mul(open)
          .mul(0.82)
          .add(l.shade.mul(normal.y.mul(0.3).add(0.34))),
      )
      .toVar();

    const wet = smoothstep(0.004, 0.05, max(albedo.g, albedo.b).sub(albedo.r))
      .mul(smoothstep(0.26, 0.1, albedo.r))
      .mul(smoothstep(0.93, 0.999, normal.y));
    const view = normalize(point.sub(cameraPosition)),
      wave = clouds.noise.sample(point.xz.mul(0.37)).rg.sub(0.5).mul(0.07);
    const glance = max(dot(reflect(view, normalize(skyward.add(vec3(wave.x, 0, wave.y)))), l.sun), 0);
    lit.addAssign(
      l.light
        .mul(pow(glance, 60).mul(0.75).add(pow(glance, 6).mul(0.07)))
        .mul(wet)
        .mul(cover),
    );

    const rim = smoothstep(0, 0.4, change)
      .mul(smoothstep(1, 0.6, change))
      .mul(land.rim);
    lit.addAssign(vec3(1.0, 0.66, 0.26).mul(rim).mul(0.35));
    const clear = exp(
      airBetween(point)
        .mul(vec3(0.62, 0.9, 1.35))
        .mul(land.framed.mul(0.4).oneMinus())
        .negate(),
    );
    return vec4(toScreen(mix(l.haze.mul(0.78), lit, clear).mul(l.power)), 1);
  })();
  return { material, hole: (area) => setArea(hole, area) };
}

/** A sheet of triangles over an area, made in slices. at(lon, lat) gives metres. */
export async function groundGeometry(area, across, down, at) {
  const count = (across + 1) * (down + 1),
    position = new Float32Array(count * 3),
    height = new Float32Array(count),
    map = new Float32Array(count * 2),
    local = [],
    breath = inSlices();
  for (let y = 0, i = 0; y <= down; y++) {
    const v = y / down,
      lat = area.north + (area.south - area.north) * v;
    for (let x = 0; x <= across; x++, i++) {
      const u = x / across,
        lon = area.west + (area.east - area.west) * u;
      position.set(toLocal(lon, lat, 0, local), i * 3);
      height[i] = Math.max(-0.1, at(lon, lat, u, v) / 1000);
      map[i * 2] = u;
      map[i * 2 + 1] = v;
    }
    await breath();
  }
  const index = new Uint32Array(across * down * 6);
  for (let y = 0, o = 0; y < down; y++) {
    for (let x = 0; x < across; x++) {
      const a = y * (across + 1) + x,
        b = a + across + 1;
      index[o++] = a;
      index[o++] = b;
      index[o++] = a + 1;
      index[o++] = b;
      index[o++] = b + 1;
      index[o++] = a + 1;
    }
    await breath();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('height', new THREE.BufferAttribute(height, 1));
  geometry.setAttribute('uv', new THREE.BufferAttribute(map, 2));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return geometry;
}

/** Slopes toward east and north as a texture, so that the relief is as fine as the heights and not as the triangles. */
export async function slopeTexture({ metres, width, height }, area) {
  const km = kmPerDegree((area.north + area.south) / 2),
    dx = (((area.east - area.west) * km.east) / width) * 2000,
    dy = (((area.north - area.south) * km.north) / height) * 2000;
  const breath = inSlices(),
    data = new Uint8Array(width * height * 4),
    pack = (v) => Math.max(0, Math.min(255, Math.round(128 + v * 127.5)));
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const row = y * width,
        west = metres[row + Math.max(0, x - 1)],
        east = metres[row + Math.min(width - 1, x + 1)];
      const north = metres[Math.max(0, y - 1) * width + x],
        south = metres[Math.min(height - 1, y + 1) * width + x];
      data[i * 4] = pack((east - west) / dx);
      data[i * 4 + 1] = pack((north - south) / dy);
      data[i * 4 + 3] = 255;
    }
    await breath();
  }
  const texture = new THREE.DataTexture(data, width, height);
  Object.assign(texture, {
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    anisotropy: 4,
    needsUpdate: true,
  });
  return texture;
}

/** outline: a picture of COUNTRY that is white inside the border. */
export function createLandUniforms(outline) {
  return {
    relief: uniform(1.7),
    front: uniform(-1000),
    centre: uniform(new THREE.Vector2()),
    rim: uniform(0),
    grain: uniform(0),
    framed: uniform(0),
    outline: texture(outline),
    outlinePlace: areaUniform(COUNTRY),
  };
}
/** Reads heights in metres anywhere: from the finest level that covers the point. */
export function heightReader(levels) {
  const read = ({ data, area }, lon, lat) => {
    const x = Math.min(data.width - 1.001, Math.max(0, ((lon - area.west) / (area.east - area.west)) * data.width - 0.5));
    const y = Math.min(data.height - 1.001, Math.max(0, ((area.north - lat) / (area.north - area.south)) * data.height - 0.5));
    const ix = Math.floor(x),
      iy = Math.floor(y),
      a = x - ix,
      b = y - iy,
      o = iy * data.width + ix,
      m = data.metres;
    return (m[o] * (1 - a) + m[o + 1] * a) * (1 - b) + (m[o + data.width] * (1 - a) + m[o + data.width + 1] * a) * b;
  };
  const covers = ({ area }, lon, lat) => lon >= area.west && lon <= area.east && lat >= area.south && lat <= area.north;
  return (lon, lat, below = levels.length) => {
    for (let i = below - 1; i >= 0; i--) if (levels[i] && covers(levels[i], lon, lat)) return read(levels[i], lon, lat);
    return 0;
  };
}

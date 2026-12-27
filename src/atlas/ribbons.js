import * as THREE from 'three/webgpu';
import {
  abs,
  attribute,
  cameraProjectionMatrix,
  cameraViewMatrix,
  exp,
  Fn,
  fract,
  max,
  mix,
  normalize,
  positionGeometry,
  smoothstep,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { RADIUS, toLocal } from './earth.js';

/** Lines on the ground that keep the same width on the screen. lines: arrays of [lon, lat]. */
function ribbonGeometry(lines, heightAt) {
  const position = [],
    ahead = [],
    height = [],
    side = [],
    along = [],
    index = [],
    local = [];
  let total = 0;
  for (const line of lines) {
    const points = line.map(([lon, lat]) => [...toLocal(lon, lat, 0, local)]);
    let way = 0;
    points.forEach((p, i) => {
      if (i) way += Math.hypot(...p.map((v, k) => v - points[i - 1][k]));
      const a = points[Math.max(0, i - 1)],
        b = points[Math.min(points.length - 1, i + 1)],
        high = heightAt(...line[i]) / 1000 + 0.12,
        o = position.length / 3;
      for (const s of [-1, 1]) {
        position.push(...p);
        ahead.push(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        height.push(high);
        side.push(s);
        along.push(way);
      }
      if (i) index.push(o - 2, o - 1, o, o - 1, o + 1, o);
    });
    total = Math.max(total, way);
  }
  const geometry = new THREE.BufferGeometry(),
    add = (name, data, size) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  add('position', position, 3);
  add('ahead', ahead, 3);
  add('height', height, 1);
  add('side', side, 1);
  add('along', along, 1);
  geometry.setIndex(index);
  return { geometry, total };
}

function ribbon(lines, heightAt, land, { width, colour, screen, order }) {
  const { geometry, total } = ribbonGeometry(lines, heightAt),
    u = { strength: uniform(1), width: uniform(width), time: uniform(0) };
  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const up = normalize(positionGeometry.add(vec3(0, RADIUS, 0))),
    point = positionGeometry.add(up.mul(attribute('height', 'float')).mul(land.relief));
  const side = varying(attribute('side', 'float')),
    along = varying(attribute('along', 'float'));
  material.vertexNode = Fn(() => {
    const place = cameraProjectionMatrix.mul(cameraViewMatrix),
      here = place.mul(vec4(point, 1)).toVar(),
      next = place.mul(vec4(point.add(normalize(attribute('ahead', 'vec3')).mul(0.5)), 1));
    const way = next.xy.div(next.w).sub(here.xy.div(here.w)).mul(screen),
      dir = normalize(way.add(vec2(1e-6, 0)));
    const off = vec2(dir.y.negate(), dir.x).mul(attribute('side', 'float')).mul(u.width).div(screen).mul(here.w);
    return vec4(here.xy.add(off), here.z, here.w);
  })();
  const painted = colour({ side, along: along.div(total), km: along, u });
  material.colorNode = painted.rgb;
  material.opacityNode = painted.a.mul(u.strength);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return { mesh, u };
}

/** The old road as a thread of light with caravans of light moving along it, and today's borders. */
export function createLines({ road, border, others, heightAt, land, screen }) {
  const gold = vec3(1.0, 0.8, 0.42),
    pale = vec3(1.0, 0.97, 0.88);
  const old = ribbon([road], heightAt, land, {
    width: 15,
    order: 8,
    screen,
    colour: Fn(({ side, along, u }) => {
      const s = abs(side),
        core = smoothstep(0.17, 0.08, s),
        glow = exp(s.mul(s).mul(-9))
          .mul(0.42)
          .mul(smoothstep(1, 0.7, s));
      const walker = fract(along.mul(5).sub(u.time.mul(0.085))),
        spark = exp(max(walker.oneMinus(), 0).mul(-26)).mul(smoothstep(1, 0.985, walker));
      const shine = core
        .mul(0.92)
        .add(glow)
        .add(spark.mul(exp(s.mul(s).mul(-16))).mul(0.9));
      return vec4(mix(gold, pale, core.mul(0.55).add(spark.mul(0.5))), shine.min(1));
    }),
  });
  const line = (lines, width, tint, strength) => {
    const made = ribbon(lines, heightAt, land, {
      width,
      order: 6,
      screen,
      colour: Fn(({ side }) => vec4(tint, smoothstep(1, 0.35, abs(side)))),
    });
    made.base = strength;
    return made;
  };
  return { old, ours: line(border, 2.1, vec3(0.95, 0.98, 0.96), 0.8), others: line(others, 1.3, vec3(0.9, 0.94, 0.98), 0.26) };
}

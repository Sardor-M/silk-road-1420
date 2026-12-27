import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, float, max, min, mix, positionWorld, smoothstep, vec2, vec3 } from 'three/tsl';
import { noise2 } from '../../../world/landscape/noise.js';
import { createGroundMaterial } from '../../../world/landscape/groundMaterial.js';
import { driftGeometry } from '../../../nature/ground/drifts.js';
import { createStreamMaterial, streamGeometry } from '../../../nature/ground/stream.js';
import { LANE, DITCHES, beside } from '../layout.js';
import { landColour } from './land.js';
import { BORDER, TRACKS, alongTrack, curve, empty, geometryOf, gridGeometry, noTrack, zoneAt } from './terrain.js';

/** Points every 0.8 m along a line, with the direction to its right. */
function stations(line) {
  const out = [];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1],
      dx = line[i][0] - ax,
      dz = line[i][1] - az,
      l = Math.hypot(dx, dz),
      n = Math.ceil(l / 0.8);
    for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push({ x: ax + (dx * k) / n, z: az + (dz * k) / n, right: [-dz / l, dx / l] });
  }
  return out;
}

/** Dust swept against the walls of the lane and under the city wall. */
const DRIFTS = [-1, 1].map((side) => ({
  points: beside(LANE.points, side * (LANE.half - 0.02)),
  side: -side,
  wide: side < 0 ? 0.7 : 0.35,
}));

/** Banks and bed of a ditch: metres to the right of its middle, and height. */
const SECTION = [
  [-0.62, -0.01],
  [-0.42, 0.045],
  [-0.27, 0.02],
  [-0.2, -0.2],
  [0, -0.3],
  [0.2, -0.2],
  [0.27, 0.02],
  [0.42, 0.045],
  [0.62, -0.01],
];
const CUT = 0.45; // the open ground is left out this close to the middle

function banksGeometry(heightAt) {
  const tracks = TRACKS.map(curve),
    data = empty(),
    index = [],
    n = new THREE.Vector3(),
    W = SECTION.length;
  for (const line of DITCHES)
    stations(line).forEach(({ x, z, right }, r) => {
      SECTION.forEach(([o, y], k) => {
        const wave = k === 4 ? 0 : 0.05 * noise2((x + z) / 0.9, k, 4),
          px = x + right[0] * (o + wave),
          pz = z + right[1] * (o + wave);
        data.position.push(px, heightAt(px, pz) + y + (k > 0 && k < W - 1 ? 0.02 * noise2((x - z) / 0.6, k, 6) : 0), pz);
        const p = SECTION[Math.max(0, k - 1)],
          q = SECTION[Math.min(W - 1, k + 1)],
          s = p[1] - q[1];
        data.normal.push(...n.set(right[0] * s, q[0] - p[0], right[1] * s).normalize());
        // the outer corners lie on the open ground and must look like it
        const [a, b] = tracks.map((t) => alongTrack(t, px, pz)),
          outside = zoneAt(px, pz, Math.min(Math.abs(a[0]), Math.abs(b[0])));
        const inner = Math.min(k, W - 1 - k);
        data.zone.push(...(inner ? [0.1, 0.3, 0, inner > 2 ? 0.8 : 0.6] : outside));
        data.trackA.push(...a, ...b);
        data.trackB.push(...noTrack(px, pz));
      });
      if (!r) return;
      for (let k = 0; k < W - 1; k++) {
        const b = data.position.length / 3 - 2 * W + k;
        index.push(b, b + 1, b + W, b + 1, b + W + 1, b + W);
      }
    });
  return geometryOf(data, index);
}

/** Open ground, ditches and water. `light` darkens the ground where it is roofed over, `maps` show it from far off. */
export function createGround({ tex, maps, sky, haze, light, fill, terrain, mirror }) {
  function toDitch() {
    const p = positionWorld.xz;
    let d = float(99);
    for (const line of DITCHES)
      for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1],
          ab = vec2(line[i][0] - ax, line[i][1] - az),
          pa = p.sub(vec2(ax, az));
        d = min(d, pa.sub(ab.mul(pa.dot(ab).div(ab.dot(ab)).clamp(0, 1))).length());
      }
    return d;
  }
  const make = () => {
    const m = createGroundMaterial(tex, sky, { green: attribute('trackB', 'vec2').y }),
      lit = light.at(positionWorld.add(vec3(0, 0.3, 0)));
    m.aoNode = lit.r.pow(0.75);
    m.emissiveNode = vec3(m.colorNode).mul(light.bounce(lit).mul(fill.lamps).add(fill.sun.mul(lit.r.oneMinus())));
    return mirror(m);
  };
  const open = make();
  open.maskNode = toDitch().greaterThan(CUT);
  // seen from high above, single prints and pebbles would only show how the pictures repeat
  const fromEdge = vec2(BORDER.w, BORDER.d).sub(positionWorld.xz.sub(vec2(BORDER.x, BORDER.z)).abs());
  const border = smoothstep(18, 2, min(fromEdge.x, fromEdge.y));
  const far = smoothstep(60, 150, positionWorld.sub(cameraPosition).length());
  open.colorNode = mix(open.colorNode, landColour(tex, maps), max(border, far));
  haze.apply(open);
  const mesh = (g, m) => {
    const o = new THREE.Mesh(g, m);
    o.receiveShadow = true;
    o.matrixAutoUpdate = false;
    return o;
  };
  const water = streamGeometry(DITCHES, { width: 0.52, level: (x, z) => terrain.heightAt(x, z) - 0.13 });
  return [
    mesh(gridGeometry(terrain.height), open),
    mesh(banksGeometry(terrain.heightAt), make()),
    mesh(driftGeometry(DRIFTS, terrain.heightAt), make()),
    mesh(water, mirror(createStreamMaterial(tex.tiles, { silt: 0.5, calm: 0.1 }))),
  ];
}

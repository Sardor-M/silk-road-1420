import * as THREE from 'three/webgpu';
import {
  attribute,
  dot,
  float,
  mix,
  positionWorld,
  cameraPosition,
  smoothstep,
  texture,
  time,
  transformNormalToView,
  vec2,
  vec3,
} from 'three/tsl';
import { SOIL } from '../tiles.js';

/** A ribbon of water along a line [[x, z], ...]. level(x, z) is the height of its surface. */
export function streamGeometry(lines, { width, level, step = 0.6 }) {
  const position = [],
    flow = [],
    index = [],
    ROW = [-1, -0.5, 0, 0.5, 1];
  for (const line of lines) {
    let run = 0,
      first = true;
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1],
        dx = line[i][0] - ax,
        dz = line[i][1] - az,
        long = Math.hypot(dx, dz),
        n = Math.ceil(long / step);
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const x = ax + (dx * k) / n,
          z = az + (dz * k) / n,
          y = level(x, z);
        for (const side of ROW) {
          position.push(x - ((dz / long) * side * width) / 2, y, z + ((dx / long) * side * width) / 2);
          flow.push(side, run + (long * k) / n, dx / long, dz / long);
        }
        if (!first) {
          for (let j = 0; j < ROW.length - 1; j++) {
            const b = position.length / 3 - ROW.length + j,
              a = b - ROW.length;
            index.push(a, a + 1, b, a + 1, b + 1, b);
          }
        }
        first = false;
      }
      run += long;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      position.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 4));
  g.setIndex(index);
  return g;
}

/**
 * Shallow water that slides along a ditch or a brook without falls; still water with speed 0.
 * tiles: the ground's texture arrays (`loadGroundTextures(...).tiles`). silt: how brown it is, 0..1. calm: 1 is a mirror.
 */
export function createStreamMaterial(tiles, { speed = 0.4, silt = 0.6, calm = 0.5, light = null } = {}) {
  const m = new THREE.MeshPhysicalNodeMaterial({ ior: 1.33, side: THREE.DoubleSide });
  const running = speed > 0,
    f = running ? attribute('flow', 'vec4') : null,
    p = positionWorld.xz;
  const across = running ? f.x : float(0),
    way = running ? f.zw : vec2(1, 0);
  // water drags at the banks, so the pattern moves slower there
  const slide = time.mul(speed);
  const wave = (at, size) => texture(tiles.slope, at.div(size)).depth(SOIL.dust).bias(2.5).rg.mul(2).sub(1);
  const lane = (size, faster, shift) => {
    if (!running) return wave(p.add(time.mul(vec2(0.021, 0.014)).mul(faster)).add(shift), size);
    return wave(vec2(across.mul(0.3).add(shift), f.y.mul(0.55).sub(slide.mul(faster).mul(0.55))), size);
  };
  const s = lane(1.3, 1, 0)
    .add(lane(0.55, 1.35, 0.4).mul(0.7))
    .add(lane(2.9, 0.7, 0.8))
    .toVar();
  const steep = float(1 - calm)
    .mul(0.5)
    .add(0.05)
    .mul(smoothstep(30, 4, positionWorld.sub(cameraPosition).length()).mul(0.7).add(0.3));
  const slope = way.mul(s.y).add(vec2(way.y.negate(), way.x).mul(s.x)).mul(steep);
  m.normalNode = transformNormalToView(vec3(slope.x, 1, slope.y).normalize());

  const bed = texture(tiles.color, p.div(0.9).add(slope.mul(0.12))).depth(SOIL.gravel).rgb;
  const look = positionWorld.sub(cameraPosition).normalize(),
    steeply = dot(look, vec3(0, -1, 0)).clamp();
  // the bed shows near the banks and where one looks straight down
  const seen = smoothstep(0.25, 1, across.abs())
    .mul(0.6)
    .add(0.4)
    .mul(steeply)
    .mul(1 - silt * 0.75);
  const deep = mix(vec3(0.03, 0.042, 0.03), vec3(0.105, 0.08, 0.045), silt);
  m.colorNode = mix(deep, bed.mul(vec3(0.42, 0.4, 0.3)), seen);
  m.roughnessNode = float(0.05);
  if (light) m.aoNode = light;
  return m;
}

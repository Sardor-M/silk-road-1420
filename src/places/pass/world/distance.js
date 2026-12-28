import * as THREE from 'three/webgpu';
import {
  attribute,
  texture,
  vec2,
  vec3,
  vec4,
  float,
  positionWorld,
  cameraPosition,
  normalWorldGeometry,
  mix,
  smoothstep,
  asin,
  atan,
  exp,
  output,
  uniform,
  time,
} from 'three/tsl';
import { fbm, noise2, smoothstep as ease, clamp01 } from '../../../world/landscape/noise.js';

const EYE = { x: 0, y: 20, z: -425 }; // the rider at the last rise

/** The air over the valley: blue where it is near and in shade, rose and gold far off. */
export function createAir(sky, haze) {
  const dawn = uniform(1),
    far = haze.distance;
  const blue = vec3(0.15, 0.195, 0.29),
    rose = vec3(0.44, 0.285, 0.235);
  const color = mix(haze.color, mix(blue, rose, smoothstep(1500, 6500, far)).mul(sky.skyIntensity.div(0.62)), dawn).toVar();
  return {
    color,
    dawn,
    /** Fades a material into this air. */
    apply(material, amount) {
      material.fog = false;
      material.outputNode = vec4(mix(output.rgb, color, amount), output.a);
      return material;
    },
    /** Share of air between the eye and a point; `thick` is the distance at which about two thirds are lost. */
    fade: (thick, most = 0.95) => exp(far.div(thick).pow(1.35).negate()).oneMinus().min(most),
  };
}

/** Range behind range to the west, the last one with snow that takes the first sun. */
export function createRanges(tex, air) {
  // distance, height above the eye in metres, size of the shapes, air in front, snow; `lift` says how much more the left side rises
  const SHEETS = [
    [4700, -35, 500, 0.5, 0, 0.7],
    [5700, 40, 760, 0.62, 0, 0.9],
    [6900, 130, 1000, 0.72, 0, 1.0],
    [8600, 330, 1500, 0.7, 1, 1.5],
  ];
  const P = [],
    A = [],
    I = [],
    COLS = 300,
    ROWS = 12;
  SHEETS.forEach(([far, high, size, thick, snow, lift], s) => {
    const start = P.length / 3;
    for (let j = 0; j <= ROWS; j++)
      for (let i = 0; i <= COLS; i++) {
        const a = -1.35 + (2.7 * i) / COLS,
          k = j / ROWS,
          r = far + k * size * 1.1,
          x = EYE.x + Math.sin(a) * r,
          z = EYE.z - Math.cos(a) * r;
        let ridge = 0,
          amp = 0.6;
        for (let o = 0, u = x / size + s * 9, v = z / size; o < 5; o++, u = u * 2.1 + 4, v = v * 2.1 - 7, amp *= 0.5)
          ridge += amp * (1 - Math.abs(noise2(u, v, 40 + s * 7 + o))) ** 2;
        // lowest beyond the city
        const side = 1 + lift * ease(0.15, -0.9, a) + 0.25 * ease(0.35, 1.0, a) - 0.35 * ease(0.32, 0.0, Math.abs(a - 0.1));
        const top = EYE.y + 230 + high * side,
          body = Math.sin(clamp01(k * 1.15) * Math.PI) ** 0.8;
        P.push(x, EYE.y - 230 + body * top * (0.42 + 0.62 * ridge + 0.22 * fbm(x / (size * 2.4), z / (size * 2.4), 2, 60 + s)), z);
        A.push(thick, snow);
        if (i < COLS && j < ROWS) {
          const q = start + j * (COLS + 1) + i;
          I.push(q, q + 1, q + COLS + 1, q + 1, q + COLS + 2, q + COLS + 1);
        }
      }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('air', new THREE.Float32BufferAttribute(A, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0, side: THREE.DoubleSide }),
    a = attribute('air', 'vec2'),
    y = positionWorld.y;
  const grain = texture(tex.blots, positionWorld.xz.div(900).add(y.div(700))).b.sub(0.5);
  const snow = smoothstep(150, 330, y.add(grain.mul(260)).add(normalWorldGeometry.y.mul(90))).mul(a.y);
  m.colorNode = mix(vec3(0.17, 0.155, 0.125).mul(grain.add(1)), vec3(0.66, 0.66, 0.74), snow);
  // each range stands with its feet in mist
  air.apply(m, mix(float(0.97), a.x, smoothstep(-170, 130, y)));
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'ranges';
  mesh.frustumCulled = false;
  return mesh;
}

/** Dawn in the sky opposite the sun: gold at the edge of the land, pale above it, and streaks of lit cloud. */
export function createDawnSky(sky, air, blots) {
  const g = new THREE.SphereGeometry(11000, 48, 24, 0, Math.PI, Math.PI * 0.18, Math.PI * 0.36);
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false });
  const d = positionWorld.sub(cameraPosition).normalize().toVar(),
    up = asin(d.y).mul(57.3).toVar(),
    round = atan(d.x, d.z.negate()).toVar();
  const gold = vec3(0.62, 0.49, 0.34),
    pale = vec3(0.47, 0.45, 0.4),
    blue = vec3(0.19, 0.27, 0.42);
  const glow = mix(mix(gold, pale, smoothstep(0.8, 6.5, up)), blue, smoothstep(6, 19, up));
  const veil = smoothstep(30, 7, up).mul(0.86);
  // long thin streaks that lie flatter toward the horizon
  const drift = vec2(round.mul(2.1).add(time.mul(0.002)), up.div(4.2).add(round.mul(0.9)));
  const cloud = smoothstep(
    0.53,
    0.72,
    texture(blots, drift.div(17))
      .b.mul(0.65)
      .add(texture(blots, drift.div(5.3).add(0.4)).b.mul(0.35)),
  )
    .mul(smoothstep(2.2, 6, up))
    .mul(smoothstep(26, 13, up))
    .mul(0.62);
  m.colorNode = mix(glow, mix(vec3(0.98, 0.78, 0.56), vec3(0.78, 0.72, 0.67), smoothstep(4, 18, up)), cloud).mul(
    sky.skyIntensity.div(0.62),
  );
  const side = smoothstep(1.5, 0.95, round.abs());
  m.opacityNode = veil.add(cloud.mul(0.8)).min(1).mul(side).mul(air.dawn);
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'dawn';
  mesh.frustumCulled = false;
  mesh.renderOrder = -9;
  mesh.rotation.y = Math.PI;
  return mesh;
}

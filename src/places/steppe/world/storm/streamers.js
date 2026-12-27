import * as THREE from 'three/webgpu';
import { LAYOUT } from '../../layout.js';
import {
  Fn,
  attribute,
  varying,
  vec2,
  vec3,
  fract,
  hash,
  instanceIndex,
  uint,
  texture,
  smoothstep,
  sin,
  cameraPosition,
  exp,
  max,
} from 'three/tsl';

const rand = (k) => hash(instanceIndex.add(uint(k * 811))),
  { cistern } = LAYOUT,
  LONG = 18,
  FIELD = 46;

/** Long snakes of sand that race low over the track with the wind, lighter than the air round them. */
export function createStreamers(ctx, { land, air, drift, flown, power, tone, thin }) {
  const g = new THREE.InstancedBufferGeometry(),
    at = [],
    index = [];
  for (let i = 0; i <= LONG; i++) {
    at.push(i / LONG, -1, 0, i / LONG, 1, 0);
    if (i < LONG) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.instanceCount = [28, 46, 70][ctx.quality.detail];
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }),
    strip = attribute('position', 'vec3'),
    side = vec2(air.dir.y, air.dir.x.negate());
  const from = cameraPosition.xz.sub(FIELD / 2),
    run = air.dir.mul(flown.mul(rand(3).mul(0.5).add(1.0)));
  const middle = fract(vec2(rand(1), rand(2)).mul(FIELD).add(run).sub(from).div(FIELD)).mul(FIELD),
    edge = smoothstep(FIELD * 0.5, FIELD * 0.34, middle.sub(FIELD / 2).length());
  const point = Fn(() => {
    const along = strip.x.sub(0.5).mul(rand(4).mul(7).add(7)),
      sway = sin(along.mul(0.55).add(flown.mul(0.35)).add(rand(5).mul(40)))
        .mul(0.45)
        .add(sin(along.mul(1.7).sub(flown.mul(0.8)).add(rand(6).mul(40))).mul(0.1));
    const p = middle
      .add(from)
      .add(air.dir.mul(along))
      .add(side.mul(sway.add(strip.y.mul(rand(7).mul(0.45).add(0.28)))));
    return vec3(p.x, land.readLevel(p).r.add(0.05).add(rand(8).mul(0.22)), p.y);
  })();
  // none of them runs down into the cutting of the steps
  const toWell = point.xz.sub(vec2(cistern.x - cistern.steps.to / 2, cistern.z)).abs();
  const open = varying(smoothstep(0, 1.5, max(toWell.x.sub(cistern.steps.to / 2), toWell.y.sub(cistern.steps.width / 2))));
  m.positionNode = point;
  const away = varying(point.sub(cameraPosition).length()),
    v = varying(strip.xy),
    seed = varying(rand(9));
  const grain = texture(drift, vec2(v.x.mul(0.42).sub(flown.mul(0.035)).add(seed), v.y.mul(0.055).add(seed.mul(7))))
    .r.mul(0.6)
    .add(texture(drift, vec2(v.x.mul(1.1).sub(flown.mul(0.08)), v.y.mul(0.13).add(seed.mul(3)))).b.mul(0.4));
  const shape = smoothstep(0, 0.22, v.x)
    .mul(smoothstep(1, 0.5, v.x))
    .mul(smoothstep(1, 0.15, v.y.abs()));
  m.opacityNode = shape
    .mul(smoothstep(0.3, 0.66, grain))
    .mul(varying(edge))
    .mul(open)
    .mul(power)
    .mul(exp(away.mul(thin).pow(2).negate()))
    .mul(0.85);
  m.colorNode = tone.mul(1.62);
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

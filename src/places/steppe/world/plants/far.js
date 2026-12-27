import * as THREE from 'three/webgpu';
import {
  Fn,
  attribute,
  cameraPosition,
  cos,
  float,
  fract,
  mix,
  positionGeometry,
  positionPrevious,
  sin,
  smoothstep,
  step,
  transformNormalToView,
  uv,
  varying,
  varyingProperty,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { lightOnce } from '../../../../nature/lit.js';
import { random } from '../../../../world/landscape/noise.js';
import { FEATHER, cover, feather, fieldColor } from '../field.js';
import { FROM_ABOVE, SINGLES, STRIP, readImpostor, singleAt, stripAt, takeImpostors } from './impostors.js';

/**
 * Pictures of plants beyond the reach of the real ones: single plants first, then whole hedges. Each ring is one mesh
 * whose copies are square plots. The plots in view are chosen every frame, and the land's map says what grows in them.
 */
const RINGS = {
  singles: { plot: 12, from: 15, to: 104, soft: 22, lies: 1 },
  hedges: { plot: 48, from: 58, to: 460, soft: 90, lies: 0 },
};
const GRASS = 0,
  BUSH = 1,
  PLUME = 2;
const SORT = { tussock: GRASS, dryGrass: GRASS, wormwood: BUSH, camelThorn: BUSH, featherGrass: PLUME };

export function createFar(ctx, tex, land, air, front, tiles) {
  const { detail } = ctx.quality,
    sheet = takeImpostors(ctx.renderer, tiles, detail),
    more = [0.45, 0.75, 1][detail];
  const object = new THREE.Group(),
    frustum = new THREE.Frustum(),
    matrix = new THREE.Matrix4(),
    ball = new THREE.Sphere();
  const rings = [
    ring(RINGS.singles, singlesPlot(random(8), Math.round(760 * more), RINGS.singles.plot)),
    ring(RINGS.hedges, hedgesPlot(random(9), Math.round(900 * more), RINGS.hedges.plot)),
  ];

  function ring(range, geometry) {
    const most = Math.ceil((range.to * 2) / range.plot + 2) ** 2;
    const where = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('plot', where);
    const mesh = lightOnce(new THREE.Mesh(geometry, front.swallow(farMaterial(range, sheet, tex, land, air))));
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    object.add(mesh);
    return { ...range, mesh, where, geometry };
  }

  function choose({ mesh, where, plot, from, to, geometry }, eye) {
    const half = plot * 0.72,
      list = where.array;
    let n = 0;
    for (let j = Math.floor((eye.z - to) / plot); j * plot < eye.z + to; j++) {
      for (let i = Math.floor((eye.x - to) / plot); i * plot < eye.x + to; i++) {
        const x = (i + 0.5) * plot,
          z = (j + 0.5) * plot,
          away = Math.hypot(x - eye.x, z - eye.z);
        if (away > to + half || away < from - half) continue;
        ball.center.set(x, land.heightAt(x, z) + 0.4, z);
        ball.radius = half + 1;
        if (!frustum.intersectsSphere(ball)) continue;
        const chance = Math.abs(Math.sin(i * 127.1 + j * 311.7) * 43758.5453) % 1;
        list.set([x, z, (Math.floor(chance * 4) * Math.PI) / 2, chance], n++ * 4);
      }
    }
    geometry.instanceCount = n;
    mesh.visible = n > 0;
    where.needsUpdate = true;
  }

  function update() {
    const { camera } = ctx;
    camera.updateMatrixWorld();
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix, camera.coordinateSystem);
    for (const r of rings) choose(r, camera.position);
  }
  return { object, update };
}

/** Upright cards. Every corner knows its card's middle, so that a card can shrink into the ground there. */
class Cards {
  constructor() {
    this.lists = { position: [], uv: [], root: [], sort: [] };
    this.index = [];
  }

  /** `second` marks the card that is not needed while the plant is seen from above. */
  add({ x, z, turn, wide, high, window: [u, v, w, h], chance, seed, sort, second = 0 }) {
    const { position, uv: at, root, sort: sorts } = this.lists,
      first = position.length / 3,
      dx = (Math.cos(turn) * wide) / 2,
      dz = (Math.sin(turn) * wide) / 2;
    for (const [side, up] of [
      [-1, 0],
      [1, 0],
      [-1, 1],
      [1, 1],
    ]) {
      position.push(dx * side, up * high, dz * side);
      at.push(u + ((side + 1) / 2) * w, v + up * h * 0.99);
      root.push(x, z, chance, seed);
      sorts.push(sort + second * 0.25, up, side);
    }
    this.index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  }

  finish() {
    const g = new THREE.InstancedBufferGeometry(),
      sizes = { position: 3, uv: 2, root: 4, sort: 3 };
    for (const [name, size] of Object.entries(sizes)) g.setAttribute(name, new THREE.Float32BufferAttribute(this.lists[name], size));
    return g.setIndex(this.index);
  }
}

/** Every plant as two crossed pictures. */
function singlesPlot(r, count, plot) {
  const cards = new Cards();
  for (let i = 0; i < count; i++) {
    const n = Math.floor(r() * SINGLES.length),
      { kind, size } = SINGLES[n],
      turn = r() * 3.14,
      wide = size * r.range(0.7, 1.25);
    const plant = { x: r.range(-0.5, 0.5) * plot, z: r.range(-0.5, 0.5) * plot, chance: r(), seed: r(), sort: SORT[kind] };
    for (const second of [0, 1]) cards.add({ ...plant, second, turn: turn + second * 1.45, wide, high: wide, window: singleAt(n) });
  }
  return cards.finish();
}

/** Pieces of hedge, standing in all directions. */
function hedgesPlot(r, count, plot) {
  const cards = new Cards();
  for (let i = 0; i < count; i++) {
    const sort = r.pick([GRASS, BUSH, PLUME]),
      share = r.range(0.3, 0.6),
      from = r.range(0, 1 - share),
      [u, v, , h] = stripAt(sort);
    cards.add({
      ...{ x: r.range(-0.5, 0.5) * plot, z: r.range(-0.5, 0.5) * plot, chance: r(), seed: r(), sort, turn: r() * 6.283 },
      wide: STRIP.long * share,
      high: STRIP.high,
      window: [u + from, v, share, h],
    });
  }
  return cards.finish();
}

function farMaterial({ from, to, soft, lies }, sheet, tex, land, air) {
  // no sheen: against a low sun it would show every card as a white cutout
  const material = new THREE.MeshPhysicalNodeMaterial({ side: THREE.DoubleSide, roughness: 1, specularIntensity: 0 });
  const plot = attribute('plot', 'vec4'),
    root = attribute('root', 'vec4'),
    sort = attribute('sort', 'vec3');
  const c = cos(plot.z),
    s = sin(plot.z),
    turned = (v) => vec2(v.x.mul(c).sub(v.y.mul(s)), v.x.mul(s).add(v.y.mul(c)));
  const info = varyingProperty('vec4', 'vFar'), // sort, loose tone, metres away, passing gust
    view = varyingProperty('vec2', 'vFarView');

  material.positionNode = Fn((builder) => {
    const at = plot.xy.add(turned(root.xy)).toVar(),
      m = land.readLevel(at).toVar(),
      grows = cover(tex.drift, at, m, 0).toVar(),
      plumes = feather(tex.drift, at, m, 0).toVar(),
      away = at.sub(cameraPosition.xz).length().toVar();
    const chance = fract(root.z.add(plot.w.mul(7.31))),
      isPlume = step(PLUME - 0.5, sort.x),
      isBush = step(BUSH - 0.5, sort.x).sub(isPlume);
    const suits = mix(grows.y.oneMinus(), grows.y, isBush).add(0.06),
      thick = mix(grows.x.mul(suits), plumes, isPlume);
    const room = smoothstep(to, to - soft, away).mul(smoothstep(from, from + soft, away));
    // under somebody in the air one plant after the other changes to its picture from above, which lies flat; a whole
    // hedge has none and leaves the place to the colour of the ground
    const steep = cameraPosition.y.sub(m.x).div(away.add(0.1)).toVar();
    if (!lies) {
      // a slope that faces the eye is seen from above as well
      const nearer = at.add(cameraPosition.xz.sub(at).normalize().mul(5));
      steep.addAssign(m.x.sub(land.readLevel(nearer).x).div(5).max(0));
    }
    const above = lies ? step(root.w.mul(0.4).add(0.35), steep).toVar() : float(0),
      hedge = lies ? step(0.2, fract(sort.x)).mul(above).oneMinus() : smoothstep(0.17, 0.05, steep);
    const size = smoothstep(0, 0.2, thick.sub(chance.mul(0.8)))
      .mul(room)
      .mul(hedge)
      .mul(root.w.mul(0.35).add(0.75))
      .toVar();
    const half = positionGeometry.xz.length(),
      spin = root.w.mul(40),
      u = half.mul(sort.z),
      v = half.mul(sort.y.mul(2).sub(1)),
      laid = vec2(u.mul(cos(spin)).sub(v.mul(sin(spin))), u.mul(sin(spin)).add(v.mul(cos(spin))));
    const flat = at.add(mix(turned(positionGeometry.xz), laid, above).mul(size)).toVar(),
      push = air.lean(at, root.w).mul(
        sort.y
          .mul(positionGeometry.y)
          .mul(size)
          .mul(above.oneMinus())
          .mul(mix(float(0.5), 0.2, isBush)),
      );
    info.assign(vec4(sort.x, grows.w, away, air.gust(at, 0)));
    view.assign(uv().add(vec2(0, above.mul(FROM_ABOVE))));
    // every corner stands on its own ground, so long cards follow the land
    const p = vec3(
      flat.x.add(push.x),
      land.readLevel(flat).x.add(mix(positionGeometry.y.sub(0.03), half.mul(0.5), above).mul(size)),
      flat.y.add(push.y),
    ).toVar();
    // plots change places in the list, so nothing may be read as movement
    if (builder.needsPreviousData()) positionPrevious.assign(p);
    return p;
  })();

  const up = varying(sort.y),
    { colour, cover: filled } = readImpostor(sheet, view),
    far = smoothstep(25, 180, info.z);
  const isPlume = step(PLUME - 0.5, info.x),
    worm = step(BUSH - 0.5, info.x).sub(isPlume);
  material.maskNode = filled.mul(smoothstep(20, 120, info.z).mul(0.9).add(1)).greaterThan(0.42);
  // feather grass turns its silver side up where a gust runs over it, so that every gust is a wave of light
  const silver = mix(float(0.92), 1.34, smoothstep(0.25, 0.9, info.w)),
    field = mix(fieldColor(worm, info.y), FEATHER, isPlume);
  const plant = mix(colour, field, far.mul(0.75))
    .mul(mix(float(1), silver, isPlume))
    .mul(smoothstep(0, 0.45, up).mul(0.4).add(0.66));
  material.colorNode = plant;
  material.emissiveNode = air.through(plant, up);
  const lean = varying(positionGeometry.xz.mul(0.35));
  material.normalNode = transformNormalToView(vec3(lean.x, 1, lean.y).normalize());
  material.receivedShadowNode = Fn(([shadow]) => shadow.mul(air.sunlit()));
  return material;
}

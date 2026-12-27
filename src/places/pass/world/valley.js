import * as THREE from 'three/webgpu';
import {
  attribute,
  texture,
  vec2,
  vec3,
  positionWorld,
  positionGeometry,
  normalWorldGeometry,
  cameraViewMatrix,
  transformDirection,
  mix,
  smoothstep,
  time,
  sin,
  varying,
} from 'three/tsl';
import { random, fbm, noise2, smoothstep as ease, lerp } from '../../../world/landscape/noise.js';
import { createHaze } from '../../../world/landscape/haze.js';
import { createMountains } from '../../../world/landscape/mountains.js';
import { FLOOR, CITY, RIVER, ROAD, CANALS, toRiver, toRoad, toCanal, plotAt, isOrchard, paintFields } from './fields.js';
import { createAir, createRanges, createDawnSky } from './distance.js';
import { createCity } from './city.js';

const FROM = -556,
  TO = -9000;

/** The Zeravshan valley below the last rise: orchards, rows of poplars, canals, the river, and Samarkand in the first sun. */
export function createValley(ctx, maps, tex, light) {
  const object = new THREE.Group(),
    sky = ctx.sky.uniforms,
    haze = createHaze(ctx.sky),
    air = createAir(sky, haze),
    { wide } = maps,
    detail = ctx.quality.detail;
  object.name = 'valley';
  const edgeX = [wide.x0 + 3, wide.x0 + (wide.nx - 3) * wide.step],
    shoulder = (x) =>
      maps.hillAt(Math.min(edgeX[1], Math.max(edgeX[0], x)), FROM - 1) +
      (x < edgeX[0] ? ease(0, 500, edgeX[0] - x) * 60 : x > edgeX[1] ? ease(0, 500, x - edgeX[1]) * 40 : 0);
  /** Slopes of the hills run out into the flat land. */
  function height(x, z) {
    const out = FROM - z,
      foot = 430 + 150 * noise2(x / 300, 3, 4) + 0.1 * Math.abs(x),
      k = ease(0, 1, out / foot);
    const flat = FLOOR + 4 * noise2(x / 420, z / 420, 8) - 5 * ease(170, 60, toRiver(x, z));
    return lerp(shoulder(x) + fbm(x / 60, z / 60, 3, 5) * 5 * ease(0, 60, out), flat, k ** 0.75);
  }
  const build = (attributes, index) => {
    const g = new THREE.BufferGeometry();
    for (const [name, [data, size]] of Object.entries(attributes)) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    g.setIndex(index);
    return g;
  };

  // the land: rows close together near the eye, far apart in the distance
  const rows = 90,
    cols = 150,
    P = [],
    F = [],
    I = [];
  for (let j = 0; j <= rows; j++) {
    const z = FROM + (TO - FROM) * (j / rows) ** 2.2,
      span = 900 + (FROM - z) * 1.25;
    for (let i = 0; i <= cols; i++) {
      const s = (i / cols) * 2 - 1,
        x = s * span * (0.45 + 0.55 * s * s),
        y = height(x, z);
      P.push(x, y, z);
      F.push(ease(FLOOR + 34, FLOOR + 8, y));
      if (i < cols && j < rows) {
        const a = j * (cols + 1) + i,
          b = a + cols + 1;
        I.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const g = build({ position: [P, 3], level: [F, 1] }, I);
  g.computeVertexNormals();
  const painted = texture(paintFields([512, 1024, 1024][detail]), positionWorld.xz.sub(vec2(-2600, -5900)).div(5200)).rgb;
  const land = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0 }),
    dry = mix(vec3(0.44, 0.37, 0.27), vec3(0.32, 0.3, 0.2), texture(tex.blots, positionWorld.xz.div(170)).b);
  land.colorNode = mix(
    dry,
    painted
      .mul(painted)
      .mul(vec3(0.78, 0.7, 0.62))
      .mul(texture(tex.blots, positionWorld.xz.div(47)).b.mul(0.9).add(0.6)),
    attribute('level', 'float'),
  );
  // crops stand upright and catch the low sun that bare ground lets pass
  const facing = (n) => transformDirection(n.add(vec3(sky.sunDir.x, 0, sky.sunDir.z).mul(1.1)).normalize(), cameraViewMatrix);
  land.normalNode = facing(normalWorldGeometry);
  air.apply(land, air.fade(3900));
  const ground = new THREE.Mesh(g, land);
  ground.renderOrder = -8;

  // river, canals and road: laid on the land in this order, because far off the depth buffer cannot tell them apart
  function ribbon(lines, width, lift = 1) {
    const RP = [],
      RI = [],
      RU = [];
    for (const points of lines)
      points.forEach(([x, z], i) => {
        const [ax, az] = points[Math.max(0, i - 1)],
          [bx, bz] = points[Math.min(points.length - 1, i + 1)],
          l = Math.hypot(bx - ax, bz - az) || 1,
          nx = -(bz - az) / l,
          nz = (bx - ax) / l,
          half = width(x, z) / 2,
          q = RP.length / 3,
          y = height(x, z) + lift;
        for (const s of [-1, 1]) {
          RP.push(x + nx * half * s, y, z + nz * half * s);
          RU.push(s, i);
        }
        if (i) RI.push(q - 2, q, q - 1, q - 1, q, q + 1);
      });
    return build({ position: [RP, 3], across: [RU, 2] }, RI);
  }
  const flat = (geometry, material, order) => {
    const mesh = new THREE.Mesh(geometry, material);
    material.depthTest = material.depthWrite = false;
    material.side = THREE.DoubleSide;
    mesh.renderOrder = order;
    return mesh;
  };
  const shine = (bright, body) => {
    const m = new THREE.MeshBasicNodeMaterial(),
      p = positionWorld.xz,
      stir = texture(tex.blots, p.div(vec2(190, 45)).add(time.mul(0.004))).b;
    const lit = light.sunAt(positionWorld),
      mirror = mix(vec3(0.24, 0.27, 0.37), vec3(1.08, 0.72, 0.46), lit).mul(sky.skyIntensity.div(0.62));
    m.colorNode = body(mirror.mul(stir.mul(0.5).add(0.75)).mul(bright), p);
    return air.apply(m, air.fade(6500));
  };
  // the Zeravshan runs in several arms between bars of gravel
  const braided = shine(1.15, (water, p) => {
    const bar = texture(tex.blots, p.div(vec2(430, 210))).b.add(texture(tex.blots, p.div(90)).b.sub(0.5).mul(0.35)),
      bank = attribute('across', 'vec2').x.abs();
    return mix(
      water,
      vec3(0.34, 0.26, 0.18).mul(light.sunAt(positionWorld).mul(0.9).add(0.3)),
      smoothstep(0.545, 0.585, bar.add(smoothstep(0.75, 1, bank).mul(0.22))),
    );
  });
  const river = flat(
    ribbon([RIVER], (x, z) => 118 + 46 * noise2(x / 260, z / 260, 2)),
    braided,
    -7,
  );
  const canals = flat(
    ribbon(CANALS, () => 6),
    shine(0.42, (water) => water),
    -6,
  );
  const dust = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
  dust.colorNode = vec3(0.46, 0.36, 0.25);
  dust.normalNode = facing(vec3(0, 1, 0));
  air.apply(dust, air.fade(3900));
  const road = flat(
    ribbon([ROAD], () => 8),
    dust,
    -5,
  );
  road.geometry.computeVertexNormals();

  // trees: poplars in rows along ditches, canals and the road; round crowns in orchards and gardens
  const r = random(8),
    stands = [[], []],
    density = [0.3, 0.7, 1][detail];
  function put(x, z, high, across, tone) {
    const y = height(x, z);
    if (z < FROM - 150 && y < FLOOR + 16 && toRiver(x, z) > 74 && toRoad(x, z) > 6.5)
      stands[z > -1500 ? 0 : 1].push([x, y - 0.5, z, high, across, tone]);
  }
  const poplar = (x, z) => put(x, z, r.range(13, 23), r.range(2.8, 4.2), r.range(0.62, 0.95)),
    round = (x, z) => put(x, z, r.range(5.5, 10), r.range(7, 11), r.range(0.8, 1.25));
  for (let i = 0, tries = 150000 * density; i < tries; i++) {
    const out = 230 + 3900 * r() ** 1.35,
      x = (r() * 2 - 1) * (330 + out * 0.95),
      z = FROM - out,
      { id, edge, row } = plotAt(x, z),
      bank = toRiver(x, z);
    if (Math.abs(x - CITY.x) < 160 && Math.abs(z - CITY.z) < 130) {
      if (r() < 0.1) (r() < 0.4 ? poplar : round)(x, z);
      continue;
    } // gardens inside the walls
    if (edge < 2.6 && row > 0.25) (row > 0.62 ? round : poplar)(x, z);
    else if (isOrchard(id) && edge > 7 && r() < 0.075) round(x, z);
    else if (bank < 135 && r() < 0.16 * ease(135, 80, bank)) round(x, z);
    else if (toCanal(x, z) < 13 && r() < 0.5) poplar(x, z);
    else if (Math.hypot((x - CITY.x) * 0.62, z - CITY.z) < 250 && r() < 0.16) (r() < 0.3 ? poplar : round)(x, z); // and all round them
  }
  ROAD.forEach(([x, z], i) => {
    if (i % 2 && z < -900) for (const s of [-1, 1]) for (const step of [0, 5]) poplar(x + s * 9.5, z - step);
  });
  const leafy = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0 }),
    spot = attribute('spot', 'vec4'),
    form = attribute('form', 'vec2');
  leafy.positionNode = positionGeometry.mul(vec3(form.x, spot.w, form.x)).add(spot.xyz);
  leafy.colorNode = vec3(0.13, 0.165, 0.048)
    .mul(varying(form.y))
    .mul(smoothstep(0, 0.7, varying(positionGeometry.y)).mul(0.75).add(0.25))
    .mul(texture(tex.blots, positionWorld.xy.add(positionWorld.zz).div(23)).b.mul(1.5).add(0.25));
  leafy.normalNode = facing(normalWorldGeometry);
  air.apply(leafy, air.fade(4300));
  const trees = stands.map((spots, k) => {
    const crown = new THREE.IcosahedronGeometry(0.5, 1 - k).translate(0, 0.5, 0),
      tg = new THREE.InstancedBufferGeometry();
    tg.setAttribute('position', crown.attributes.position);
    tg.setAttribute('normal', crown.attributes.normal);
    tg.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((s) => s.slice(0, 4))), 4));
    tg.setAttribute('form', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((s) => s.slice(4))), 2));
    tg.instanceCount = spots.length;
    const mesh = new THREE.Mesh(tg, leafy);
    mesh.frustumCulled = false;
    return mesh;
  });

  // hamlets of clay houses among the trees
  const HP = [],
    HN = [],
    HI = [],
    house = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  for (let k = 0; k < 26; k++) {
    const out = 520 + 2900 * r(),
      x0 = (r() * 2 - 1) * (200 + out * 0.8),
      z0 = FROM - out;
    if (toRiver(x0, z0) < 170 || Math.hypot(x0 - CITY.x, z0 - CITY.z) < 330) continue;
    for (let i = 0; i < 9; i++) {
      const x = x0 + r.range(-38, 38),
        z = z0 + r.range(-24, 24),
        size = [r.range(7, 13), r.range(4, 6.5), r.range(6, 9)],
        y = height(x, z),
        first = HP.length / 3;
      if (y > FLOOR + 16) continue;
      for (let v = 0; v < house.attributes.position.count; v++) {
        HP.push(
          x + house.attributes.position.getX(v) * size[0],
          y + house.attributes.position.getY(v) * size[1],
          z + house.attributes.position.getZ(v) * size[2],
        );
        HN.push(house.attributes.normal.getX(v), house.attributes.normal.getY(v), house.attributes.normal.getZ(v));
      }
      for (const v of house.index.array) HI.push(first + v);
    }
  }
  const clay = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
  clay.colorNode = vec3(0.44, 0.34, 0.24);
  air.apply(clay, air.fade(4300));
  const hamlets = new THREE.Mesh(build({ position: [HP, 3], normal: [HN, 3] }, HI), clay);

  // mist lies along the river and in the hollows, as many soft sheets with no edge
  const MG = [],
    MU = [],
    MI = [];
  const sheet = (x, z, w, h) => {
    const q = MG.length / 3,
      k = q / 4;
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      MG.push(x + (u - 0.5) * w, height(x, z) - h * 0.3 + v * h, z);
      MU.push(u, v, k);
    }
    MI.push(q, q + 1, q + 2, q, q + 2, q + 3);
  };
  RIVER.forEach(([x, z], i) => {
    if (i % 7 === 0 && Math.abs(x) < 2600) sheet(x + r.range(-60, 60), z + r.range(-50, 70), r.range(380, 760), r.range(34, 58));
  });
  for (let i = 0; i < 34; i++) {
    const out = 480 + 2600 * r(),
      x = (r() * 2 - 1) * (150 + out * 0.9);
    if (Math.abs(x - CITY.x) > 420 || out < 1500) sheet(x, FROM - out, r.range(300, 800) + out * 0.12, r.range(26, 52));
  }
  const mist = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }),
    at = attribute('at', 'vec3');
  const wisps = texture(tex.blots, vec2(at.x.mul(0.55).add(at.z.mul(0.37)).add(time.mul(0.0009)), at.y.mul(0.2).add(at.z.mul(0.61)))).b,
    bell = sin(at.x.mul(3.1416)).pow(2),
    lying = smoothstep(0.31, 0.66, at.y).mul(smoothstep(1, 0.5, at.y));
  mist.colorNode = mix(vec3(0.215, 0.235, 0.32), vec3(0.8, 0.56, 0.42), light.sunAt(positionWorld)).mul(sky.skyIntensity.div(0.62));
  mist.opacityNode = smoothstep(0.26, 0.66, wisps).mul(bell).mul(lying).mul(0.8);
  const bands = new THREE.Mesh(build({ position: [MG, 3], at: [MU, 3] }, MI), mist);
  bands.renderOrder = 3;
  bands.frustumCulled = false;

  // round the gorge itself stand the hills of Samarkand; to the west this valley has ranges of its own
  const mountains = createMountains(tex, haze),
    Q = mountains.geometry.attributes.position,
    kept = [],
    K = mountains.geometry.index.array;
  for (let i = 0; i < K.length; i += 3) if (Q.getZ(K[i]) > -900) kept.push(K[i], K[i + 1], K[i + 2]);
  mountains.geometry.setIndex(kept);
  mountains.position.set(0, -144, -700);

  const only = [ground, river, canals, road, ...trees, hamlets, createCity(air), bands, createRanges(tex, air)];
  object.add(...only, mountains, createDawnSky(sky, air, tex.blots));
  for (const o of object.children) {
    o.castShadow = false;
    o.matrixAutoUpdate = false;
    o.updateMatrix();
  }
  // hidden inside the gorge; the first frames draw everything once, so that nothing halts the ride later
  const culled = only.map((o) => o.frustumCulled);
  let first = 3;
  function update(camera) {
    haze.update(ctx.scene);
    air.dawn.value = ctx.sky.time === 'dawn' ? 1 : 0;
    const warm = first-- > 0,
      near = warm || camera.position.z < -290 || camera.position.y > 45;
    only.forEach((o, i) => {
      o.visible = near;
      o.frustumCulled = !warm && culled[i];
    });
  }
  return { object, height, update };
}

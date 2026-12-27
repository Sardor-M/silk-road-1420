import * as THREE from 'three/webgpu';
import { attribute, cos, float, instancedBufferAttribute, mix, positionGeometry, sin, smoothstep, uniform, vec3 } from 'three/tsl';
import { random } from '../../../../world/landscape/noise.js';
import { height } from '../plan.js';
import { flier, stander } from './birdShapes.js';
import { createCranes } from './cranes.js';

/** Metres at which a flock flies up, seconds until it is back, and birds in each. */
const REACH = 15,
  REST = 75,
  FLOCK = 11;
/** Where flocks sit in the reeds and on the bars, and which way they leave: x, z, heading, kind. */
const FLOCKS = [
  [21, -34, 2.2, 'small'],
  [18, -72, 4.4, 'duck'],
  [34, -100, 3.6, 'small'],
  [22, -132, 4.2, 'small'],
  [-26, -166, 4.9, 'duck'],
  [-50, -100, 5.6, 'duck'],
  [-66, -142, 4.5, 'small'],
  [-100, -62, 5.2, 'duck'],
  [-300, -96, 3.2, 'small'],
  [-300, -150, 2.6, 'small'],
];
/** White egrets fishing in the shallows. */
const EGRETS = [
  [-44, -118],
  [-40.5, -103],
  [-71, -108],
  [-83, -121],
  [-97, -77],
  [-92, -122.5],
  [-161, -56],
  [-247, -98],
];
const FLYING = {
  small: {
    shape: { long: 0.24, wing: 0.2, chord: 0.1, neck: 0 },
    color: [0.05, 0.04, 0.034],
    belly: [0.1, 0.08, 0.06],
    beat: 31,
    climb: 8,
    pace: 9.5,
    lasts: 14,
  },
  duck: {
    shape: { long: 0.52, wing: 0.44, chord: 0.17, neck: 0.1 },
    color: [0.105, 0.08, 0.055],
    belly: [0.26, 0.21, 0.16],
    beat: 24,
    climb: 10,
    pace: 12,
    lasts: 16,
  },
  egret: {
    shape: { long: 0.62, wing: 0.7, chord: 0.24, neck: 0.03, legs: 0.28 },
    color: [0.8, 0.78, 0.74],
    belly: [0.72, 0.7, 0.66],
    beat: 11,
    climb: 7,
    pace: 6.5,
    lasts: 30,
  },
};

/**
 * Birds that fly up from their place at their own moment and are gone after `lasts` seconds. The way is worked out on
 * the graphics card from two rows of numbers a bird: where and when it starts, and its heading, speed, turn and chance.
 */
function takeOff(now, count, { shape, color, belly, beat, climb, pace, lasts }) {
  const row = (fill) => new THREE.InstancedBufferAttribute(new Float32Array(count * 4).fill(fill), 4).setUsage(THREE.DynamicDrawUsage);
  const starts = row(-999),
    ways = row(0),
    start = instancedBufferAttribute(starts),
    way = instancedBufferAttribute(ways),
    chance = way.w;
  const age = now.sub(start.w).max(0),
    alive = now.greaterThan(start.w).and(age.lessThan(lasts));
  const p = positionGeometry,
    out = p.x.abs();

  const flap = sin(now.mul(beat).add(chance.mul(40)))
      .mul(0.75)
      .add(0.15),
    wings = out.mul(flap).add(out.mul(out).mul(flap).mul(0.8));
  const heading = way.x.add(way.z.mul(age).mul(0.16)).add(sin(age.mul(1.3).add(chance.mul(9))).mul(0.1));
  const run = age
    .mul(pace)
    .mul(smoothstep(-0.5, 1.6, age).mul(0.7).add(0.3))
    .mul(way.y);
  const rise = smoothstep(0, 5.5, age).mul(climb).mul(chance.mul(0.6).add(0.7)).add(age.mul(0.5));
  const nose = mix(float(0.55), float(0.05), smoothstep(0, 4, age)),
    sn = sin(heading),
    cs = cos(heading);
  const at = vec3(
    start.x.add(sn.mul(run)).add(p.x.mul(cs)).add(p.z.mul(sn)),
    start.y.add(rise).add(p.y).add(wings).add(p.z.mul(nose)),
    start.z.add(cs.mul(run)).add(p.z.mul(cs)).sub(p.x.mul(sn)),
  );

  const material = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.8 });
  material.positionNode = alive.select(at, vec3(0, -50, 0));
  material.colorNode = mix(vec3(...belly), vec3(...color), smoothstep(-0.02, 0.02, p.y));
  const geometry = flier(shape),
    object = new THREE.Mesh(geometry, material);
  geometry.instanceCount = count;
  object.frustumCulled = false;
  return {
    object,
    fly(i, { x, y, z, at: moment, heading: toward, speed, turn, chance: own }) {
      starts.array.set([x, y, z, moment], i * 4);
      ways.array.set([toward, speed, turn, own], i * 4);
      starts.needsUpdate = ways.needsUpdate = true;
    },
  };
}

/** Birds: flocks that burst out of the reeds as somebody comes near, egrets that lift off, and cranes passing the sun. */
export function createBirds(ctx) {
  const object = new THREE.Group(),
    r = random(77),
    now = uniform(0),
    cranes = createCranes(now, r);
  const used = { small: 0, duck: 0 };
  const flocks = FLOCKS.map(([x, z, heading, kind]) => ({ x, z, heading, kind, first: used[kind]++ * FLOCK, ready: 0 }));
  const up = {
    small: takeOff(now, used.small * FLOCK, FLYING.small),
    duck: takeOff(now, used.duck * FLOCK, FLYING.duck),
    egret: takeOff(now, EGRETS.length, FLYING.egret),
  };
  object.add(cranes.object, ...Object.values(up).map((kind) => kind.object));

  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.85 }),
    shape = stander();
  material.colorNode = attribute('color', 'vec3');
  const egrets = EGRETS.map(([x, z], i) => {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, height(x, z), z);
    mesh.rotation.y = r() * 6.28;
    mesh.scale.setScalar(r.range(0.92, 1.08));
    mesh.castShadow = true;
    object.add(mesh);
    return { mesh, i, ready: 0, turn: mesh.rotation.y };
  });

  function startle(flock, t) {
    flock.ready = t + REST;
    for (let k = 0; k < FLOCK; k++) {
      const x = flock.x + r.range(-3.2, 3.2),
        z = flock.z + r.range(-3.2, 3.2);
      up[flock.kind].fly(flock.first + k, {
        x,
        y: Math.max(0, height(x, z)) + (flock.kind === 'small' ? 2.4 : 0.6),
        z,
        at: t + r() ** 2 * 1.5,
        heading: flock.heading + r.range(-0.35, 0.35),
        speed: r.range(0.85, 1.15),
        turn: r.range(-0.5, 0.5),
        chance: r(),
      });
    }
  }

  function watch(egret, visitor, t) {
    const { mesh, i } = egret,
      { x, y, z } = mesh.position;
    mesh.visible = t > egret.ready;
    if (!mesh.visible) return;
    mesh.rotation.y = egret.turn + 0.5 * Math.sin(t * 0.13 + i * 2) * Math.sin(t * 0.31 + i);
    if (Math.hypot(x - visitor.x, visitor.y - y, z - visitor.z) > REACH * 0.62) return;
    egret.ready = t + REST;
    const heading = Math.atan2(x - visitor.x, z - visitor.z);
    up.egret.fly(i, { x, y: y + 0.5, z, at: t, heading, speed: 1, turn: r.range(-0.7, 0.7), chance: r() });
  }

  return {
    object,
    update(t) {
      now.value = t;
      cranes.update(t);
      const visitor = ctx.player?.position;
      if (!visitor) return;
      for (const flock of flocks) {
        if (t >= flock.ready && Math.hypot(flock.x - visitor.x, visitor.y, flock.z - visitor.z) < REACH) startle(flock, t);
      }
      for (const egret of egrets) watch(egret, visitor, t);
    },
  };
}

import * as THREE from 'three/webgpu';
import { cameraPosition, dot, instancedBufferAttribute, max, positionWorld, pow, smoothstep, uniform, uv, vec2, vec3 } from 'three/tsl';
import { LAYOUT } from '../../layout.js';
import { height } from '../plan.js';

const { ferry: F } = LAYOUT,
  COUNT = 240;
/** Ground lower than this is under water. */
const WET = -0.03;
/** Height of the eye below which a carpet stirs the water. */
const SKIM = 5;
/** Seconds between two looks at what moves in the water. */
const PAUSE = 0.17;

/** Small bright sprites thrown from the water. now and sun are uniforms. */
function createDrops(ctx, now, sun) {
  const row = (fill) => new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4).fill(fill), 4).setUsage(THREE.DynamicDrawUsage);
  const starts = row(-99),
    moves = row(0),
    start = instancedBufferAttribute(starts),
    move = instancedBufferAttribute(moves);
  const u = ctx.sky.uniforms,
    age = now.sub(start.w),
    y = start.y.add(move.y.mul(age)).sub(age.mul(age).mul(4.9));
  const toSun = max(dot(positionWorld.sub(cameraPosition).normalize(), u.sunDir), 0);
  const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
  material.positionNode = vec3(start.x.add(move.x.mul(age)), y, start.z.add(move.z.mul(age)));
  material.scaleNode = vec2(move.w, move.w.mul(1.5));
  material.opacityNode = smoothstep(0.5, 0.2, uv().sub(0.5).length())
    .mul(smoothstep(-0.02, 0.03, y))
    .mul(age.lessThan(1.2).select(0.75, 0));
  material.colorNode = u.horizon
    .mul(u.skyIntensity)
    .mul(0.9)
    .add(u.sunColor.mul(sun).mul(pow(toSun, 6).mul(0.7).add(0.05)));
  const object = new THREE.Sprite(material);
  object.count = COUNT;
  object.frustumCulled = false;
  object.renderOrder = 7;

  let next = 0;
  return {
    object,
    fling(x, z, force, count) {
      for (let i = 0; i < count; i++) {
        const k = (next++ % COUNT) * 4,
          angle = Math.random() * 6.283,
          cs = Math.cos(angle),
          sn = Math.sin(angle);
        const out = (0.25 + 0.75 * Math.random()) * (0.35 + force),
          up = (0.7 + 1.5 * Math.random()) * (0.55 + 0.75 * force);
        starts.array.set([x + cs * 0.12, 0.01, z + sn * 0.12, now.value], k);
        moves.array.set([cs * out, up, sn * out, 0.016 + 0.034 * Math.random() ** 2], k);
      }
      starts.needsUpdate = moves.needsUpdate = true;
    },
  };
}

/** Drops thrown up by wading feet, and rings on the water around everything that moves through it. */
export function createSplashes(ctx, water, crossing, waders) {
  const now = uniform(0),
    sun = uniform(1),
    drops = createDrops(ctx, now, sun);
  let owed = 0,
    turn = 0;
  const near = ({ x, z }, d) => Math.hypot(x - ctx.camera.position.x, z - ctx.camera.position.z) < d;

  ctx.events.on('step', ({ x, z, speed }) => {
    if (height(x, z) > WET || crossing.deckAt(x, z) !== null) return;
    const force = Math.min(1, Math.max(0, speed) / 5.2);
    water.ring(x, z, 0.7 + 0.6 * force);
    drops.fling(x, z, force, 9 + Math.round(16 * force));
  });

  /** One of the three caravan camels each time; its feet fall about a metre before or behind its middle. */
  function caravan() {
    const string = ctx.modules.camel?.caravan?.where();
    if (!(string?.speed > 0.25)) return;
    const { first, last } = string,
      k = (turn % 3) / 2;
    const x = first.x + (last.x - first.x) * k + (Math.random() - 0.5) * 1.9;
    const z = first.z + (last.z - first.z) * k + (Math.random() - 0.5) * 0.7;
    if (height(x, z) > WET || !near({ x, z }, 45)) return;
    water.ring(x, z, 0.85);
    if (near({ x, z }, 25)) drops.fling(x, z, 0.1, 3);
  }

  function ferry() {
    const { x, speed } = crossing.state;
    if (Math.abs(speed) < 0.3 || turn % 2 === 0) return;
    water.ring(x + Math.sign(speed) * (F.length / 2 - 0.2), F.z + (Math.random() - 0.5) * F.width * 1.1, 1);
  }

  /** The wind under a carpet that skims the river. */
  function carpet() {
    if ((ctx.carpet?.state ?? 'none') === 'none') return;
    const { x, y, z } = ctx.camera.position,
      low = 1 - y / SKIM;
    if (low <= 0 || height(x, z) > WET) return;
    water.ring(x + Math.random() - 0.5, z + Math.random() - 0.5, 0.6 + low);
    drops.fling(x, z, 0.3 * low, 6);
  }

  return {
    object: drops.object,
    update(dt, t) {
      now.value = t;
      sun.value = ctx.sky.values.sunIntensity;
      owed += dt;
      if (owed < PAUSE) return;
      owed = 0;
      turn++;
      caravan();
      ferry();
      carpet();
      const wader = turn % 7 === 0 && waders.find((p) => near(p, 40));
      if (wader) water.ring(wader.x, wader.z, 0.45);
    },
  };
}

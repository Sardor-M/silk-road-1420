import * as THREE from 'three/webgpu';
import { color, exp, float, instancedBufferAttribute, mx_noise_float, positionLocal, smoothstep, uniform, uv, vec2, vec3 } from 'three/tsl';
import { STAR } from '../../ui/girih.js';
import { drape, painted, plain } from '../shapes.js';

const widest = Math.max(...STAR.map(([x, y]) => Math.hypot(x, y)));

export function starGeometry(size, depth = 0.05, hole = 0) {
  const ring = (k) => STAR.map(([x, y]) => new THREE.Vector2((x / widest) * k, (y / widest) * k)),
    shape = new THREE.Shape(ring(size));
  if (hole) shape.holes.push(new THREE.Path(ring(size * hole).reverse()));
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.25,
    bevelSize: depth * 0.25,
    bevelSegments: 1,
    steps: 1,
  }).translate(0, 0, -depth / 2);
}

/** A belted robe gapes under an arm that is raised or held away: a gusset of the same cloth, a little inside each armhole. */
export function createGussets(parent) {
  const cloth = uniform(new THREE.Color()),
    material = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }),
    shape = new THREE.SphereGeometry(1, 20, 14),
    [across, up, ahead, low, left, right] = Array.from({ length: 6 }, () => new THREE.Vector3()),
    turned = new THREE.Matrix4();
  material.colorNode = cloth.mul(mx_noise_float(positionLocal.mul(2.6)).mul(0.16).add(1));
  const sides = [left, right].map((at) => {
    const mesh = new THREE.Mesh(shape, material);
    mesh.scale.set(0.056, 0.158, 0.088);
    mesh.visible = false;
    parent.add(mesh);
    return { mesh, at };
  });
  return {
    material,
    show(on) {
      for (const { mesh } of sides) mesh.visible = on;
    },
    /** Call it last in p.act, when the body has its pose. */
    follow(body, { look: { robe } }) {
      body.where('shoulder.L', left);
      body.where('shoulder.R', right);
      body.where('neck', up).sub(body.where('spine', low)).normalize();
      ahead.crossVectors(across.subVectors(left, right), up).normalize();
      turned.makeBasis(across.crossVectors(up, ahead), up, ahead);
      for (const { mesh, at } of sides) {
        mesh.position
          .copy(at)
          .lerp(at === left ? right : left, 0.2)
          .addScaledVector(up, -0.118);
        mesh.quaternion.setFromRotationMatrix(turned);
      }
      cloth.value.setRGB(...[0, 1, 2].map((i) => robe[i] * 0.9 + robe[i + 4] * 0.045));
    },
  };
}

/** Paint that is as bright at midnight as at noon. Call shine() every frame. */
export function createGlow(ctx) {
  const level = uniform(1);
  return {
    paint(hex, { strength = 1, opacity = null } = {}) {
      const m = new THREE.MeshBasicNodeMaterial({ fog: false });
      m.colorNode = color(hex).mul(strength).mul(level);
      if (opacity !== null) Object.assign(m, { transparent: true, depthWrite: false, side: THREE.DoubleSide, opacityNode: float(opacity) });
      return m;
    },
    shine() {
      level.value = 0.85 / Math.max(0.2, ctx.sky.values.exposure);
    },
  };
}

export const mix = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ease = (k) => {
  const t = clamp(k, 0, 1);
  return t * t * (3 - 2 * t);
};
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const mixAll = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
/** A slow, never repeating sway between -1 and 1. */
export const sway = (t, seed = 0) =>
  Math.sin(t * 0.73 + seed) * 0.5 + Math.sin(t * 1.61 + seed * 2.3) * 0.3 + Math.sin(t * 2.93 + seed * 4.1) * 0.2;

/** A ring in the picture that follows a point of the world. */
export function createRing(slot) {
  const it = document.createElement('i');
  it.className = 'play-ring';
  slot.append(it);
  return {
    show({ x, y, ahead = true }, size, good = false) {
      it.hidden = !ahead;
      it.style.translate = `${x - size / 2}px ${y - size / 2}px`;
      it.style.width = it.style.height = `${size}px`;
      it.classList.toggle('good', good);
    },
    hide() {
      it.hidden = true;
    },
    remove() {
      it.remove();
    },
  };
}

/** A mark in the picture, -1..1 both ways: right where the pointer is, or pushed about with the arrow keys. */
export function createCursor(pointer, { speed = 1, left = -1, right = 1, low = -1, high = 1 } = {}) {
  const at = {
    x: 0,
    y: 0,
    move(dt) {
      const s = pointer.steer(1);
      at.x = clamp(s.keys ? at.x + s.x * speed * dt : s.x, left, right);
      at.y = clamp(s.keys ? at.y + s.y * speed * dt : s.y, low, high);
    },
  };
  return at;
}

/** The people around a game. seats: where they stand, [x, z] on the game's own ground; all look at `middle`. */
export function createCrowd(stage, seats, middle = [0, 0]) {
  const { cast, extras } = stage;
  return {
    settle() {
      extras.forEach((p, i) => {
        const [x, z] = seats[i];
        stage.place(p, x, z, Math.atan2(middle[0] - x, middle[1] - z));
        p.start = { x: p.x, z: p.z, heading: p.heading };
      });
    },
    cheer(share = 1) {
      extras.forEach((p, i) => {
        if (!p.clipFirst.startsWith('sit') && Math.random() < share) p.cheers = 1.8 + (i % 3) * 0.3;
      });
    },
    update(dt) {
      for (const p of extras) {
        if (p.cheers > 0) {
          p.cheers -= dt;
          cast.play(p, 'wave');
        } else cast.rest(p, dt);
      }
    },
  };
}

/** Dust that is kicked up and settles. */
export function createDust(ctx, most = 90) {
  const row = (fill) => new THREE.InstancedBufferAttribute(new Float32Array(most * 4).fill(fill), 4).setUsage(THREE.DynamicDrawUsage),
    starts = row(-99),
    moves = row(0),
    now = uniform(0),
    u = ctx.sky.uniforms,
    sun = uniform(1);
  const start = instancedBufferAttribute(starts),
    move = instancedBufferAttribute(moves),
    age = now.sub(start.w).max(0),
    way = exp(age.mul(-2.2)).oneMinus().mul(0.45);
  const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
  material.positionNode = start.xyz.add(move.xyz.mul(way));
  material.scaleNode = vec2(move.w.mul(age.mul(1.9).add(0.5)));
  material.opacityNode = smoothstep(0.5, 0.05, uv().sub(0.5).length())
    .mul(smoothstep(1.5, 0.1, age))
    .mul(0.34);
  material.colorNode = vec3(0.62, 0.47, 0.32).mul(u.horizon.mul(u.skyIntensity).mul(0.75).add(u.sunColor.mul(sun).mul(0.22)));
  const object = new THREE.Sprite(material);
  Object.assign(object, { count: most, frustumCulled: false, renderOrder: 6 });
  let next = 0;
  return {
    object,
    /** size and force in metres, and metres a second. */
    puff({ x, y, z }, { count = 10, size = 0.3, force = 1, up = 0.6 } = {}) {
      for (let i = 0; i < count; i++) {
        const k = (next++ % most) * 4,
          a = Math.random() * 6.283,
          f = force * (0.3 + 0.7 * Math.random());
        starts.array.set([x + Math.cos(a) * size * 0.4, y + 0.04 + Math.random() * size * 0.3, z + Math.sin(a) * size * 0.4, now.value], k);
        moves.array.set([Math.cos(a) * f, up * Math.random(), Math.sin(a) * f, size * (0.6 + 0.8 * Math.random())], k);
      }
      starts.needsUpdate = moves.needsUpdate = true;
    },
    update(dt) {
      now.value += dt;
      sun.value = ctx.sky.values.sunIntensity;
    },
  };
}

/** Light pieces that fly off and fall: shards of a gourd, or feathers, which `drag` keeps in the air. */
export function createPieces(ctx, { geometry, material, most = 24, drag = 0, seconds = 3 }) {
  const mesh = new THREE.InstancedMesh(geometry, material, most),
    hidden = new THREE.Matrix4().makeScale(0, 0, 0),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    size = new THREE.Vector3();
  const all = Array.from({ length: most }, () => ({ left: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), turn: 0, spin: 0, size: 1 }));
  Object.assign(mesh, { castShadow: true, receiveShadow: true, frustumCulled: false });
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  all.forEach((_, i) => mesh.setMatrixAt(i, hidden));
  let next = 0;
  return {
    object: mesh,
    burst(at, count, force = 2) {
      for (let i = 0; i < count; i++) {
        const it = all[next++ % most],
          a = Math.random() * 6.283;
        it.p.copy(at);
        it.v.set(Math.cos(a) * force * Math.random(), force * (0.2 + 0.8 * Math.random()), Math.sin(a) * force * Math.random());
        Object.assign(it, { left: seconds, turn: a, spin: (Math.random() - 0.5) * 16, size: 0.6 + Math.random() * 0.7 });
      }
    },
    update(dt) {
      let any = false;
      all.forEach((it, i) => {
        if (it.left <= 0) return;
        any = true;
        it.left -= dt;
        const low = ctx.heightAt(it.p.x, it.p.z) + 0.02,
          lies = it.p.y <= low;
        it.v.multiplyScalar(Math.exp(-drag * dt));
        if (!lies) it.v.y -= 9.8 * dt;
        else it.v.set(0, 0, 0);
        it.p.addScaledVector(it.v, dt);
        if (it.p.y < low) it.p.y = low;
        if (!lies) it.turn += it.spin * dt * (drag ? 0.3 : 1);
        m.compose(it.p, q.setFromEuler(e.set(it.turn, it.turn * 0.7, i)), size.setScalar(it.size * Math.min(1, it.left * 2)));
        mesh.setMatrixAt(i, it.left > 0 ? m : hidden);
      });
      if (any) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** A ring drawn on the ground with lime. */
export function createLine(radius, width = 0.09) {
  const geometry = new THREE.RingGeometry(radius - width / 2, radius + width / 2, 120, 2).rotateX(-Math.PI / 2),
    material = plain(1, { transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    mesh = new THREE.Mesh(painted(geometry, [0.72, 0.68, 0.6]), material);
  mesh.receiveShadow = true;
  return { mesh, material, lay: (heightAt, at) => drape(mesh, heightAt, { ...at, above: 0.012 }) };
}

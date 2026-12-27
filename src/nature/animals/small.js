import * as THREE from 'three/webgpu';
import { Fn, attribute, positionGeometry, positionPrevious, sin, vec3 } from 'three/tsl';
import { air } from '../air.js';
import { TAU, around, ease, headingOf, mix, turnTo } from './motion.js';

/** Lizards that lie in the sun and dart away. plan: { x, z, r, count } */
export function createLizards(zoo, { x, z, r = 2, count = 2 }, heightAt, random) {
  const all = Array.from({ length: count }, () => ({
    animal: zoo.add('lizard', {
      ...around(random, x, z, r),
      heading: random() * TAU,
      scale: mix(0.8, 1.2, random()),
      bright: mix(0.9, 1.2, random()),
    }),
    wait: 2 + random() * 6,
    run: 0,
    phase: random() * TAU,
    goal: null,
  }));
  return {
    update(dt, eye) {
      for (const l of all) {
        const { animal: a } = l,
          near = Math.hypot(a.x - eye.x, a.z - eye.z) < 1.6;
        l.wait -= dt;
        if (l.wait < 0 || (near && !l.goal)) {
          l.goal = around(random, x, z, r);
          l.wait = 3 + random() * 9;
        }
        if (l.goal) {
          const dx = l.goal.x - a.x,
            dz = l.goal.z - a.z;
          a.heading += turnTo(a.heading, headingOf(dx, dz)) * ease(dt, 12);
          if (Math.hypot(dx, dz) < 0.05) l.goal = null;
        }
        l.run += ((l.goal ? 1.1 : 0) - l.run) * ease(dt, 12);
        a.x += Math.sin(a.heading) * l.run * dt;
        a.z += Math.cos(a.heading) * l.run * dt;
        a.y = heightAt(a.x, a.z);
        l.phase += l.run * dt * 95;
        const wave = Math.min(1, l.run),
          s = Math.sin(l.phase) * wave;
        a.turn('chest', 0, s * 0.22);
        a.turn('neck', l.run < 0.1 ? -0.15 - Math.max(0, Math.sin(l.wait * 5)) * 0.18 : 0, -s * 0.2);
        a.turn('tail', 0, -s * 0.35);
        a.turn('brush', 0, Math.cos(l.phase) * wave * 0.5);
        for (const [leg, k] of [
          ['armL', 1],
          ['thighR', -1],
          ['armR', 1],
          ['thighL', -1],
        ])
          a.turn(leg, 0, s * k * 0.7);
      }
    },
  };
}

/** Dragonflies that hang over water and shoot to the next place. plan: { x, y, z, r, count } */
export function createDragonflies(zoo, { x, y = 0.6, z, r = 2, count = 3 }, heightAt, random) {
  const spot = () => ({ ...around(random, x, z, r), up: y * mix(0.5, 1.5, random()) });
  const all = Array.from({ length: count }, () => {
    const at = spot();
    return {
      animal: zoo.add('dragonfly', { x: at.x, y: heightAt(at.x, at.z) + at.up, z: at.z, bright: mix(0.8, 1.4, random()) }),
      at,
      wait: random() * 3,
      phase: random() * TAU,
    };
  });
  return {
    update(dt) {
      for (const d of all) {
        const { animal: a } = d;
        d.wait -= dt;
        if (d.wait < 0) {
          d.at = spot();
          d.wait = 0.7 + random() * 3.5;
        }
        d.phase += dt;
        const k = ease(dt, 5),
          dx = d.at.x - a.x,
          dz = d.at.z - a.z;
        if (Math.hypot(dx, dz) > 0.15) a.heading += turnTo(a.heading, headingOf(dx, dz)) * ease(dt, 14);
        a.x += dx * k;
        a.z += dz * k;
        a.y += (heightAt(a.x, a.z) + d.at.up + Math.sin(d.phase * 3) * 0.02 - a.y) * k;
        const beat = Math.sin(d.phase * 190) * 0.55;
        for (const [name, side, part] of [
          ['wingL', 1, 1],
          ['wingR', -1, 1],
          ['handL', 1, -1],
          ['handR', -1, -1],
        ])
          a.turn(name, 0, 0, side * (beat * part + 0.1));
      }
    },
  };
}

/** Flies and gnats that circle in the light: one draw for the whole place. list: [{ x, y, z, r, count }] */
export function createFlies(list, random) {
  const place = [],
    way = [];
  for (const { x, y, z, r = 0.5, count = 10 } of list) {
    for (let i = 0; i < count; i++) {
      place.push(x, y, z, r * mix(0.3, 1, random()));
      way.push(random() * TAU, random() * TAU, mix(0.7, 1.6, random()), mix(0.7, 1.3, random()));
    }
  }
  const g = new THREE.InstancedBufferGeometry(),
    body = new THREE.OctahedronGeometry(1, 0);
  g.setAttribute('position', body.attributes.position);
  g.setAttribute('normal', body.attributes.normal);
  g.setAttribute('centre', new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
  g.setAttribute('way', new THREE.InstancedBufferAttribute(new Float32Array(way), 4));
  g.instanceCount = place.length / 4;
  const material = new THREE.MeshStandardNodeMaterial({ color: 0x2a231c, roughness: 0.35 });
  const at = (t) => {
    const c = attribute('centre', 'vec4'),
      w = attribute('way', 'vec4'),
      k = t.mul(w.z);
    const wide = vec3(sin(k.mul(2.1).add(w.x)), sin(k.mul(2.9).add(w.y)).mul(0.6), sin(k.mul(1.7).add(w.x.mul(2))));
    const quick = vec3(sin(k.mul(9.1).add(w.y)), sin(k.mul(7.3).add(w.x)), sin(k.mul(11.3).add(w.y.mul(3)))).mul(0.22);
    return wide
      .add(quick)
      .mul(c.w)
      .add(c.xyz)
      .add(positionGeometry.mul(vec3(0.0022, 0.0018, 0.0034)).mul(w.w));
  };
  material.positionNode = Fn((builder) => {
    if (builder.needsPreviousData?.()) positionPrevious.assign(at(air.before.time));
    return at(air.now.time);
  })();
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.name = 'flies';
  return mesh;
}

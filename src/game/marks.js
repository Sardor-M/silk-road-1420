import * as THREE from 'three/webgpu';
import { color, float, smoothstep, uniform, uv } from 'three/tsl';
import { STAR } from '../ui/girih.js';

const GOLD = 0xf2b84a,
  GLAZE = 0x46d2cf,
  GATES = 3,
  ITEMS = 12;
const HOLE = 0.8; // how much of a star gate is open

function starShape(size, hole = 0) {
  const ring = (k) => STAR.map(([x, y]) => new THREE.Vector2(x * k, y * k)),
    reach = Math.max(...STAR.map(([x, y]) => Math.hypot(x, y)));
  const shape = new THREE.Shape(ring(size / reach));
  if (hole) shape.holes.push(new THREE.Path(ring((size / reach) * hole).reverse()));
  return shape;
}
const solid = (shape, depth, bevel) => {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    steps: 1,
  });
  return g.translate(0, 0, -depth / 2);
};
function pouch() {
  const line = [
    [0, 0],
    [0.09, 0.01],
    [0.13, 0.06],
    [0.125, 0.12],
    [0.07, 0.18],
    [0.035, 0.2],
    [0.06, 0.25],
    [0.05, 0.26],
    [0, 0.24],
  ];
  return new THREE.LatheGeometry(
    line.map(([x, y]) => new THREE.Vector2(x, y)),
    14,
  );
}

/** Stars over people with work, a column of light over a goal, star gates of a race, and things to be found. */
export function createMarks(ctx) {
  const object = new THREE.Group(),
    glow = uniform(1);
  object.name = 'game-marks';
  object.userData.moves = true;

  /** Unlit, and as bright at midnight as at noon. */
  function bright(hex, strength = 1, fade = null) {
    const m = new THREE.MeshBasicNodeMaterial({ fog: false });
    m.colorNode = color(hex).mul(strength).mul(glow);
    if (fade)
      Object.assign(m, {
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        opacityNode: fade,
        blending: THREE.AdditiveBlending,
      });
    return m;
  }
  const paints = {
    gold: bright(GOLD),
    glaze: bright(GLAZE),
    white: bright(0xeef2ec),
    rose: bright(0xff5a4a),
    dim: bright(GOLD, 0.45, float(0.4)),
  };
  function add(geometry, material, parent = object) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    mesh.userData.moves = true;
    parent.add(mesh);
    return mesh;
  }

  const small = solid(starShape(0.24), 0.05, 0.015),
    wide = solid(starShape(3.4, HOLE), 0.16, 0.05);
  const leather = new THREE.MeshStandardNodeMaterial({ color: 0x8a4a22, roughness: 0.72 });
  const givers = [],
    items = Array.from({ length: ITEMS }, () => {
      const mesh = add(pouch(), leather),
        star = add(small, paints.glaze, mesh);
      mesh.castShadow = true;
      star.scale.setScalar(0.5);
      star.visible = true;
      return { mesh, star };
    });
  const gates = Array.from({ length: GATES }, (_, i) => add(wide, i ? paints.dim : paints.gold));
  const ring = add(new THREE.RingGeometry(1.9, 2.2, 48).rotateX(-Math.PI / 2), bright(GLAZE, 1, float(0.75)));
  const column = add(
    new THREE.CylinderGeometry(1.9, 1.9, 16, 32, 1, true).translate(0, 8, 0),
    bright(GLAZE, 0.7, smoothstep(1, 0, uv().y).pow(2.5).mul(0.42)),
  );
  const spot = new THREE.Vector3();
  let time = 0;

  /** Grows with the distance, so that it can be read from the other end of a street. */
  const far = (mesh, from, to) => mesh.scale.setScalar(Math.max(from, Math.min(to, ctx.camera.position.distanceTo(mesh.position) / 16)));

  return {
    object,
    glow,
    /** list: { x, y, z, story, trades, plays } */
    showGivers(list) {
      while (givers.length < list.length) givers.push(add(small, paints.gold));
      givers.forEach((mesh, i) => {
        const it = list[i];
        mesh.visible = !!it;
        if (!it) return;
        mesh.material = it.story ? paints.glaze : it.trades ? paints.white : it.plays ? paints.rose : paints.gold;
        mesh.position.set(it.x, it.y + 2.25, it.z);
      });
    },
    showGoal(at) {
      ring.visible = column.visible = !!at;
      if (!at) return;
      ring.position.set(at.x, ctx.heightAt(at.x, at.z) + 0.07, at.z);
      column.position.copy(ring.position);
    },
    /** list: the next gates, { x, y, z, heading } */
    showGates(list) {
      gates.forEach((mesh, i) => {
        const it = list[i];
        mesh.visible = !!it;
        if (!it) return;
        mesh.position.set(it.x, it.y, it.z);
        mesh.rotation.y = it.heading;
      });
    },
    showItems(list) {
      items.forEach(({ mesh }, i) => {
        const it = list[i];
        mesh.visible = !!it;
        if (it) mesh.position.set(it.x, ctx.heightAt(it.x, it.z), it.z);
      });
    },
    project(at) {
      spot.set(at.x, at.y, at.z).project(ctx.camera);
      return { x: (spot.x * 0.5 + 0.5) * innerWidth, y: (0.5 - spot.y * 0.5) * innerHeight, ahead: spot.z < 1 };
    },
    update(dt) {
      time += dt;
      glow.value = 0.85 / Math.max(0.2, ctx.sky.values.exposure);
      givers.forEach((mesh, i) => {
        if (!mesh.visible) return;
        mesh.rotation.y = time * 1.2 + i;
        far(mesh, 0.5, 4);
      });
      for (const { mesh, star } of items) {
        if (!mesh.visible) continue;
        star.position.y = 0.62 + Math.sin(time * 2 + mesh.position.x) * 0.05;
        star.rotation.y = time * 1.6;
      }
      gates.forEach((mesh, i) => {
        if (mesh.visible) mesh.rotation.z = Math.sin(time * 0.8 + i) * 0.1;
      });
      ring.scale.setScalar(1 + Math.sin(time * 2.6) * 0.05);
    },
  };
}

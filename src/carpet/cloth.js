import * as THREE from 'three/webgpu';
import { Fn, attribute, mix, normalMap, positionGeometry, positionPrevious, texture, vec3 } from 'three/tsl';
import { clamp, damp, lerp, smooth } from '../actors/camel/math.js';
import { addStreetLight } from '../actors/camel/streetlight.js';

const HALF_WIDE = 0.7,
  HALF_LONG = 1.1,
  THICK = 0.01;
const ACROSS = 28,
  ALONG = 60;
const CURL = { from: 0.3, radius: 0.5 }; // where the front begins to rise, and how tightly
const KNOTS = 110,
  STRAND = 5; // tassels at each end, rings along each of them
const TASSEL = 0.082;
export const SEAT = { x: 0, z: -0.02 };
const HANDS = 0.27; // metres from the middle line to each hand
const CORNERS = 3;

/** What sun and dust have done to the dyes. */
const AGED = vec3(0.8, 0.7, 0.6);
const EVERYWHERE = new THREE.Sphere(new THREE.Vector3(), 2.6);
const v = new THREE.Vector3(),
  along = new THREE.Vector3(),
  across = new THREE.Vector3(),
  up = new THREE.Vector3();
const hang = new THREE.Vector3(),
  knot = new THREE.Vector3(),
  side = new THREE.Vector3(),
  front = new THREE.Vector3();

/** Positions and normals that are written anew every frame. `before` tells the picture where each corner was. */
function movingShape(corners, uv, index) {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'before']) {
    g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(corners * 3), 3).setUsage(THREE.DynamicDrawUsage));
  }
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.boundingSphere = EVERYWHERE;
  return g;
}

const moved = Fn((builder) => {
  if (builder.needsPreviousData()) positionPrevious.assign(attribute('before', 'vec3'));
  return positionGeometry;
});

async function loadWool(assets) {
  const picture = (name, kind) => assets.texture(`textures/carpet/${name}.webp`, { kind, repeat: false, large: true });
  const [color, normal, orm] = await Promise.all([picture('color', 'color'), picture('normal', 'data'), picture('orm', 'data')]);
  const wool = (options) => new THREE.MeshStandardNodeMaterial({ roughness: 0.95, ...options });
  const pile = wool(),
    under = wool(),
    fringe = wool({ side: THREE.DoubleSide });
  const dyed = texture(color).rgb.mul(AGED);
  pile.colorNode = dyed;
  // the back shows the same knots without their pile: flatter and paler
  under.colorNode = dyed.mul(0.62).add(vec3(0.05, 0.036, 0.02));
  pile.normalNode = normalMap(texture(normal));
  pile.aoNode = texture(orm).r.mul(0.7).add(0.3);
  pile.roughnessNode = texture(orm).g;
  fringe.colorNode = mix(vec3(0.27, 0.19, 0.11), vec3(0.42, 0.32, 0.2), attribute('uv').y);
  for (const m of [pile, under, fringe]) m.positionNode = moved();
  return { pile, under, fringe };
}

function sheet(material, faceDown = false) {
  const uv = [],
    index = [],
    row = ACROSS + 1;
  for (let j = 0; j <= ALONG; j++) for (let i = 0; i <= ACROSS; i++) uv.push(i / ACROSS, j / ALONG);
  for (let j = 0; j < ALONG; j++) {
    for (let i = 0; i < ACROSS; i++) {
      const a = j * row + i;
      const pair = [a, a + row, a + 1, a + 1, a + row, a + row + 1];
      index.push(...(faceDown ? pair.reverse() : pair));
    }
  }
  return new THREE.Mesh(movingShape(uv.length / 2, uv, index), material);
}

function strands(material) {
  const uv = [],
    index = [],
    each = STRAND * CORNERS;
  for (let n = 0; n < KNOTS * 2; n++) {
    for (let r = 0; r < STRAND; r++) {
      for (let c = 0; c < CORNERS; c++) {
        uv.push(c / CORNERS, r / (STRAND - 1));
        if (r === STRAND - 1) continue;
        const a = n * each + r * CORNERS + c,
          b = n * each + r * CORNERS + ((c + 1) % CORNERS);
        index.push(a, b, a + CORNERS, b, b + CORNERS, a + CORNERS);
      }
    }
  }
  return new THREE.Mesh(movingShape(uv.length / 2, uv, index), material);
}

/** An old carpet of 1.4 by 2.2 metres that flies: it ripples with the wind, curls up in front and lies flat on the ground. */
export async function createCloth(ctx) {
  const { pile, under, fringe } = await loadWool(ctx.assets),
    object = new THREE.Group();
  const face = sheet(pile),
    back = sheet(under, true),
    tassels = strands(fringe),
    parts = [face, back, tassels];
  const now = { wind: 0.2, turn: 0, air: 1, wave: 0, shiver: 0 };
  object.name = 'carpet';
  object.add(...parts);
  for (const part of parts) {
    part.castShadow = part !== back;
    part.receiveShadow = true;
  }
  let lit = false,
    fresh = true;

  /** Where the point that lies at x, z on the flat carpet is, seen from its middle. */
  function bend(x, z, out) {
    const { wind, turn, air, wave, shiver } = now,
      edge = Math.abs(x) / HALF_WIDE,
      tail = smooth(0.1, -HALF_LONG, z);
    // the one who sits on it holds it still
    const still = 1 - 0.88 * Math.exp(-(((z - SEAT.z) / 0.42) ** 2) - (x / 0.46) ** 2);
    const roll = Math.sin(z * 4.1 + wave) * (0.25 + 1.5 * tail) + 0.45 * Math.sin(z * 7.3 + wave * 1.6 + x * 1.9) * (0.3 + tail);
    const flap = edge ** 3 * Math.sin(z * 6.2 + wave * 1.35 + (x > 0 ? 0.9 : 0)) * 1.3;
    let y = (roll + flap) * (0.01 + 0.03 * wind) * still * air + shiver * 0.02 * Math.sin(z * 11 + wave * 2.3) * edge;
    y += x * turn * 0.1 * (z - 0.1) * air - edge ** 2 * 0.035 * air - 0.022 * (1 - still);
    const s = z - CURL.from;
    if (s <= 0 || air < 0.01) return out.set(x, y, z);
    // the hands hold the middle up; the corners follow late
    const lift = air * (1 - 0.34 * smooth(0.32, HALF_WIDE, Math.abs(x)) + 0.05 * Math.sin(wave * 0.8 + x * 3) * edge);
    const angle = (s / CURL.radius) * lift,
      r = s / Math.max(angle, 1e-3);
    return out.set(x, y + r * (1 - Math.cos(angle)), CURL.from + r * Math.sin(angle));
  }

  /** The axes of the surface at a point: across it, along it and out of it. */
  function frame(x, z) {
    bend(x + 0.01, z, across);
    bend(x - 0.01, z, v);
    across.sub(v).normalize();
    bend(x, z + 0.01, along);
    bend(x, z - 0.01, v);
    along.sub(v).normalize();
    up.crossVectors(along, across);
    return bend(x, z, v);
  }

  function drawSheets() {
    const [top, below] = [face, back].map(({ geometry: { attributes: a } }) => ({ at: a.position.array, normal: a.normal.array }));
    const P = top.at,
      row = ACROSS + 1;
    for (let j = 0, o = 0; j <= ALONG; j++) {
      for (let i = 0; i <= ACROSS; i++, o += 3) {
        bend((i / ACROSS - 0.5) * 2 * HALF_WIDE, (j / ALONG - 0.5) * 2 * HALF_LONG, v).toArray(P, o);
      }
    }
    const between = (a, b, out) => out.set(P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]);
    for (let j = 0, n = 0; j <= ALONG; j++) {
      for (let i = 0; i <= ACROSS; i++, n++) {
        between(i > 0 ? n - 1 : n, i < ACROSS ? n + 1 : n, across);
        between(j > 0 ? n - row : n, j < ALONG ? n + row : n, along);
        up.crossVectors(along, across).normalize();
        up.toArray(top.normal, n * 3);
        const rim = i === 0 || j === 0 || i === ACROSS || j === ALONG;
        v.fromArray(P, n * 3)
          .addScaledVector(up, rim ? 0 : -THICK)
          .toArray(below.at, n * 3);
        up.negate().toArray(below.normal, n * 3);
      }
    }
  }

  /** Tassels fall, and stream behind when it goes fast. */
  function drawTassels() {
    const {
        position: { array: P },
        normal: { array: N },
      } = tassels.geometry.attributes,
      { wind, wave, air } = now;
    let o = 0;
    for (let n = 0; n < KNOTS * 2; n++) {
      const end = n < KNOTS ? 1 : -1,
        x = (((n % KNOTS) + 0.5) / KNOTS - 0.5) * 2 * (HALF_WIDE - 0.012),
        odd = Math.sin(n * 12.9898) * 0.5,
        // tassels under a hand are held down, or they would come through its back
        held = end > 0 ? air * (1 - smooth(0.06, 0.085, Math.abs(Math.abs(x) - HANDS))) : 0;
      knot.copy(frame(x, end * HALF_LONG));
      side.copy(across);
      hang.copy(along).multiplyScalar(end);
      const streaming = air * Math.min(1, 0.25 + wind),
        long = TASSEL * (1 + odd * 0.3) * (1 - 0.86 * held);
      const flutter = Math.sin(wave * 2.1 + n * 1.7) * (0.12 + 0.5 * wind) * air * (1 - held);
      v.set(odd * 0.25 + flutter * 0.4, air < 0.5 ? -0.02 : -0.75 + flutter * 0.5, air < 0.5 ? end : -streaming * 1.2);
      for (let r = 0; r < STRAND; r++) {
        const t = r / (STRAND - 1),
          thick = lerp(0.0029, 0.0013, t) * (r === 1 ? 1.45 : 1);
        if (r)
          knot.addScaledVector(
            along
              .copy(hang)
              .lerp(v, t * 0.95)
              .normalize(),
            long / (STRAND - 1),
          );
        front.crossVectors(along, side).normalize();
        for (let c = 0; c < CORNERS; c++, o += 3) {
          const a = (c / CORNERS) * Math.PI * 2;
          up.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(front, Math.sin(a));
          up.toArray(N, o);
          P[o] = knot.x + up.x * thick;
          P[o + 1] = knot.y + up.y * thick;
          P[o + 2] = knot.z + up.z * thick;
        }
      }
    }
  }

  function draw() {
    for (const {
      geometry: { attributes: a },
    } of parts)
      a.before.array.set(a.position.array);
    drawSheets();
    drawTassels();
    for (const {
      geometry: { attributes: a },
    } of parts) {
      if (fresh) a.before.array.set(a.position.array);
      a.position.needsUpdate = a.normal.needsUpdate = a.before.needsUpdate = true;
    }
    fresh = false;
  }

  return {
    object,
    /** speed in metres a second, turn in radians a second, air: 1 flying, 0 lying on the ground, shake: 0..1 of a hard turn. */
    update(dt, { speed, turn, air, shake = 0 }) {
      const light = ctx.local?.light;
      if (light && !lit) {
        lit = true;
        for (const m of [pile, under, fringe]) addStreetLight(m, light);
      }
      now.wind = damp(now.wind, clamp(speed / 30, 0.12, 1.15), 2.5, dt);
      now.turn = damp(now.turn, turn, 5, dt);
      now.air = air;
      now.shiver = damp(now.shiver, shake, 6, dt);
      now.wave += dt * (2.6 + speed * 0.42);
      draw();
    },
    /** The front edge where a hand holds it: the point, and the axes there. side: 1 left, -1 right. */
    edge(which, out) {
      out.at.copy(frame(which * HANDS, HALF_LONG - 0.03));
      out.along.copy(along);
      out.up.copy(up);
      return out;
    },
    /** The surface under the one who sits. */
    seat: (out) => bend(SEAT.x, SEAT.z, out),
  };
}

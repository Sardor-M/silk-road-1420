import * as THREE from 'three/webgpu';
import { attribute, cross, exp, max, mix, normalize, positionGeometry, smoothstep, texture, uniform, varying, vec3 } from 'three/tsl';
import { getLanguage } from '../../../../ui/text.js';
import { BRIGHT } from './catalog.js';
import { STARS_TO_SCENE, apply, fromAngles } from './heavens.js';
import { FIGURES } from './names.js';

const FAR = 6900,
  GAP = 0.009,
  RING = 0.022;
const LABEL = { width: 1536, height: 320, wide: 0.54 };

const direction = ({ lon, lat }) => new THREE.Vector3(...apply(STARS_TO_SCENE, fromAngles(lon, lat)));

function starDirections() {
  const found = new Map(),
    counts = {};
  for (const star of BRIGHT) {
    counts[star.name] = (counts[star.name] ?? -1) + 1;
    found.set(star.name + counts[star.name], direction(star));
  }
  return found;
}

function ring(centre) {
  const side = new THREE.Vector3(0, 1, 0).cross(centre).normalize(),
    up = centre.clone().cross(side);
  const point = (i) => {
    const a = (i / 28) * Math.PI * 2;
    return centre
      .clone()
      .addScaledVector(side, Math.cos(a) * RING)
      .addScaledVector(up, Math.sin(a) * RING)
      .normalize();
  };
  return Array.from({ length: 28 }, (_, i) => [point(i), point(i + 1), 0]);
}

/** Every figure as pieces [from, to, gap], with its middle and how far it spreads. */
function measure(stars, { lines }) {
  const pieces = [],
    used = new Set();
  for (const line of lines) {
    const chain = line.split(' ').map((id) => stars.get(id));
    chain.forEach((at) => used.add(at));
    if (chain.length === 1) pieces.push(...ring(chain[0]));
    for (let i = 1; i < chain.length; i++) pieces.push([chain[i - 1], chain[i], GAP]);
  }
  const middle = [...used].reduce((sum, at) => sum.add(at), new THREE.Vector3()).normalize();
  return { pieces, middle, spread: Math.max(...[...used].map((at) => at.angleTo(middle))) };
}

/** Thin lines that stop short of the stars they join. */
function drawLines(figures, pixel, strength) {
  const all = figures.flatMap(({ pieces }, figure) => pieces.map(([a, b, gap]) => ({ a, b, gap, figure })));
  const base = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0),
    geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(base.index);
  geometry.setAttribute('position', base.getAttribute('position'));
  geometry.instanceCount = all.length;
  const ends = ({ a, b, gap }) => {
    const share = gap / a.angleTo(b);
    return [a.clone().lerp(b, share), b.clone().lerp(a, share)];
  };
  const fill = (name, pick) => geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(all.flatMap(pick)), 3));
  fill('begin', (piece) => ends(piece)[0].toArray());
  fill('finish', (piece) => ends(piece)[1].toArray());
  const lit = new THREE.InstancedBufferAttribute(new Float32Array(all.length), 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('lit', lit);

  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const a = attribute('begin', 'vec3'),
    b = attribute('finish', 'vec3'),
    on = mix(a, b, positionGeometry.x);
  const across = normalize(cross(b.sub(a), on)).mul(positionGeometry.y.mul(pixel).mul(5));
  material.positionNode = on.add(across).mul(FAR);
  const beside = varying(positionGeometry.y.mul(6)),
    glow = varying(attribute('lit', 'float').mul(smoothstep(0.01, 0.1, on.y)));
  material.colorNode = vec3(0.62, 0.78, 1.0)
    .mul(max(exp(beside.mul(beside).mul(-0.9)).sub(0.01), 0))
    .mul(glow)
    .mul(strength);
  const mesh = new THREE.Mesh(geometry, material);
  Object.assign(mesh, { frustumCulled: false, renderOrder: -7 });
  return {
    mesh,
    setLit(levels) {
      all.forEach(({ figure }, i) => {
        lit.array[i] = levels[figure];
      });
      lit.needsUpdate = true;
    },
  };
}

/** The name under the figure one looks at. */
function createLabel() {
  const canvas = document.createElement('canvas'),
    pen = canvas.getContext('2d');
  Object.assign(canvas, { width: LABEL.width, height: LABEL.height });
  const map = new THREE.CanvasTexture(canvas),
    strength = uniform(0);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  // drawn over walls too, so that a figure low in the sky keeps its name
  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  material.colorNode = texture(map).rgb.mul(strength);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, LABEL.height / LABEL.width), material);
  Object.assign(mesh, { frustumCulled: false, renderOrder: -6 });
  return {
    mesh,
    strength,
    write({ name, old }) {
      const language = getLanguage(),
        middle = LABEL.width / 2;
      pen.fillStyle = '#000';
      pen.fillRect(0, 0, LABEL.width, LABEL.height);
      pen.textAlign = 'center';
      pen.fillStyle = '#dfe9ff';
      pen.font = '88px Amiri, Palatino, Georgia, serif';
      pen.fillText(name[language], middle, 110, LABEL.width - 40);
      pen.fillStyle = '#9fb0cc';
      pen.font = '46px Amiri, Palatino, Georgia, serif';
      pen.fillText(old[language], middle, 190, LABEL.width - 40);
      map.needsUpdate = true;
    },
  };
}

/** The old figures of the sky. They appear while somebody lies on the roof; the one looked at glows and tells its name. */
export function createFigures(pixel) {
  const stars = starDirections(),
    figures = FIGURES.map((plan) => ({ ...plan, ...measure(stars, plan) }));
  const strength = uniform(0),
    lines = drawLines(figures, pixel, strength),
    label = createLabel();
  const object = new THREE.Group(),
    levels = figures.map(() => 0),
    view = new THREE.Vector3(),
    down = new THREE.Vector3();
  let wanted = 0,
    written = -1;
  object.name = 'star-figures';
  object.visible = false;
  object.add(lines.mesh, label.mesh);

  function nearest() {
    let best = 0.42,
      found = -1;
    figures.forEach(({ middle, spread }, i) => {
      const away = Math.max(0, middle.angleTo(view) - spread * 0.35);
      if (away < best) {
        best = away;
        found = i;
      }
    });
    return found;
  }

  function placeLabel(camera) {
    const { middle, spread } = figures[written];
    down.set(0, -1, 0).applyQuaternion(camera.quaternion);
    label.mesh.position
      .copy(middle)
      .addScaledVector(down, spread * 0.85 + 0.045)
      .normalize()
      .multiplyScalar(FAR);
    label.mesh.quaternion.copy(camera.quaternion);
    label.mesh.scale.setScalar(FAR * LABEL.wide);
  }

  return {
    object,
    show(on) {
      wanted = on ? 1 : 0;
    },
    get current() {
      return written;
    },
    update(dt, camera) {
      strength.value += (wanted - strength.value) * Math.min(1, dt * 1.6);
      object.visible = strength.value > 0.01;
      if (!object.visible) return;
      camera.getWorldDirection(view);
      const now = nearest(),
        ease = Math.min(1, dt * 3.2);
      levels.forEach((level, i) => {
        levels[i] += ((i === now ? 0.4 : 0.05) - level) * ease;
      });
      lines.setLit(levels);
      const ready = now === written && now >= 0;
      label.strength.value += ((ready ? strength.value : 0) - label.strength.value) * Math.min(1, dt * 5);
      if (!ready && label.strength.value < 0.03 && now >= 0) label.write(figures[(written = now)]);
      if (written >= 0) placeLabel(camera);
    },
  };
}

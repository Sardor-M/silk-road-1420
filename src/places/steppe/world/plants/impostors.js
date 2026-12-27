import * as THREE from 'three/webgpu';
import { attribute, float, int, sqrt, texture, uv, varying, vec2, vec4 } from 'three/tsl';
import { COVER } from '../../../../nature/plants/cover.js';
import { random } from '../../../../world/landscape/noise.js';
import { dry } from './tint.js';

/**
 * Pictures of the plants that stand near the visitor, for those that stand far away. They are taken from the same
 * shapes while the place loads, so near and far cannot differ.
 */
const COLUMNS = 4,
  CELL = 512;
/** kind, form, and the width and height in metres that its picture covers. */
export const SINGLES = [
  { kind: 'tussock', form: 0, size: 1.0 },
  { kind: 'tussock', form: 1, size: 1.1 },
  { kind: 'dryGrass', form: 0, size: 0.7 },
  { kind: 'dryGrass', form: 2, size: 0.8 },
  { kind: 'wormwood', form: 0, size: 0.95 },
  { kind: 'wormwood', form: 1, size: 0.75 },
  { kind: 'camelThorn', form: 0, size: 1.0 },
  { kind: 'featherGrass', form: 0, size: 1.3 },
];
/** Hedges eight metres long: grass, bushes, feather grass. */
export const STRIP = { long: 8, high: 1 };
const STRIPS = [
  { plants: 64, kinds: ['tussock', 'tussock', 'dryGrass', 'dryGrass', 'wormwood'] },
  { plants: 34, kinds: ['wormwood', 'wormwood', 'camelThorn', 'tussock'] },
  { plants: 60, kinds: ['featherGrass', 'featherGrass', 'featherGrass', 'tussock'] },
];
const SINGLE_ROWS = 2,
  STRIP_ROW = (COLUMNS * STRIP.high) / STRIP.long,
  TOPS = SINGLE_ROWS + STRIPS.length * STRIP_ROW,
  ROWS = TOPS + SINGLE_ROWS;

/** Where a picture lies in the sheet: [u, v, wide, high], v upward from the foot of the plant. */
export const singleAt = (i) => [(i % COLUMNS) / COLUMNS, Math.floor(i / COLUMNS) / ROWS, 1 / COLUMNS, 1 / ROWS];
/** How much higher in the sheet the same single plant is seen from straight above. */
export const FROM_ABOVE = TOPS / ROWS;
export const stripAt = (i) => [0, (SINGLE_ROWS + i * STRIP_ROW) / ROWS, 1, STRIP_ROW / ROWS];

function plainMaterial(tiles) {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }),
    traits = varying(attribute('traits', 'vec4'));
  const at = vec2(uv().x, uv().y.oneMinus()),
    paint = texture(tiles.color, at).depth(int(traits.x.add(0.5)));
  m.maskNode = paint.a.greaterThan(0.4);
  const colour = dry(paint.rgb.mul(traits.y.mul(0.68).add(0.32)));
  // kept as a square root, because eight bits are too few for dark linear colours
  m.colorNode = vec4(sqrt(colour), 1);
  m.opacityNode = float(1);
  return m;
}

export function takeImpostors(renderer, tiles, detail) {
  const scene = new THREE.Scene(),
    material = plainMaterial(tiles),
    r = random(71),
    shapes = new Map();
  const shapeOf = (kind, form) => {
    const key = `${kind} ${form}`;
    if (!shapes.has(key)) shapes.set(key, COVER[kind].make[form](random(900 + form * 7 + kind.length)).finish());
    return shapes.get(key);
  };
  const plant = (kind, form, x, y, z, scale, turn = 0, tip = 0) => {
    const mesh = new THREE.Mesh(shapeOf(kind, form), material);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(scale);
    mesh.rotation.set(tip, turn, 0);
    mesh.frustumCulled = false;
    scene.add(mesh);
  };
  SINGLES.forEach(({ kind, form, size }, i) => {
    const x = (i % COLUMNS) + 0.5,
      row = Math.floor(i / COLUMNS);
    plant(kind, form, x, row + 0.012, 0, 1 / size);
    plant(kind, form, x, TOPS + row + 0.5, 0, 0.96 / size, 0, Math.PI / 2);
  });
  STRIPS.forEach(({ plants, kinds }, row) => {
    const scale = COLUMNS / STRIP.long,
      foot = SINGLE_ROWS + row * STRIP_ROW + 0.004;
    for (let i = 0; i < plants; i++) {
      const kind = r.pick(kinds),
        x = ((i + r.range(0.1, 0.9)) / plants) * COLUMNS,
        form = Math.floor(r() * COVER[kind].make.length);
      const size = scale * r.range(0.5, 1.15),
        z = r.range(-0.5, 0.5),
        turn = r() * 6.283;
      // plants that reach over an end come in again at the other, so that hedges can follow each other
      for (const shift of [-COLUMNS, 0, COLUMNS]) {
        if (x + shift > -0.4 && x + shift < COLUMNS + 0.4) plant(kind, form, x + shift, foot, z, size, turn);
      }
    }
  });

  const camera = new THREE.OrthographicCamera(0, COLUMNS, ROWS, 0, 0.1, 10);
  camera.position.z = 5;
  const share = detail > 1 ? 1 : 0.5;
  const sheet = new THREE.RenderTarget(COLUMNS * CELL * share, ROWS * CELL * share, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    anisotropy: 4,
  });
  const before = renderer.getRenderTarget(),
    clear = renderer.getClearColor(new THREE.Color()).clone(),
    alpha = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(sheet);
  renderer.render(scene, camera);
  renderer.setRenderTarget(before);
  renderer.setClearColor(clear, alpha);
  for (const shape of shapes.values()) shape.dispose();
  material.dispose();
  return sheet.texture;
}

/** Colour and cover of the picture at a node of texture coordinates. */
export function readImpostor(sheet, at) {
  const t = texture(sheet, vec2(at.x, at.y.oneMinus())).toVar(),
    root = t.rgb.div(t.a.max(0.02));
  return { colour: root.mul(root), cover: t.a };
}

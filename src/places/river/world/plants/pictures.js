import * as THREE from 'three/webgpu';
import {
  attribute,
  cameraPosition,
  cos,
  float,
  frameId,
  int,
  interleavedGradientNoise,
  mix,
  positionGeometry,
  positionWorld,
  screenCoordinate,
  sin,
  smoothstep,
  texture,
  transformNormalToView,
  uniformArray,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import { COLUMNS, KINDS, NAMES, ROWS } from './kinds.js';

const CORNERS = [
    [-0.5, 0],
    [0.5, 0],
    [0.5, 1],
    [-0.5, 1],
  ],
  SQUARE = [0, 1, 2, 0, 2, 3];

const cells = uniformArray(
  NAMES.map((n) => {
    const [x, y, w, h] = KINDS[n].cell;
    return new THREE.Vector4(x / COLUMNS, y / ROWS, w / COLUMNS, h / ROWS);
  }),
);
const sizes = uniformArray(NAMES.map((n) => new THREE.Vector2(KINDS[n].width, KINDS[n].height)));
const isKind = (start) =>
  uniformArray(
    NAMES.map((n) => (n.startsWith(start) ? 1 : 0)),
    'float',
  );
const bushy = isKind('tamarisk'),
  woody = isKind('turanga');

function squares(count) {
  const g = new THREE.InstancedBufferGeometry(),
    corner = [],
    index = [];
  for (let q = 0; q < count; q++) {
    for (const [a, b] of CORNERS) corner.push(a, b, q);
    index.push(...SQUARE.map((i) => i + q * 4));
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(corner, 3));
  g.setIndex(index);
  return g;
}

/**
 * Pictures of plants. facing: one square turned to the eye, for the horizon; otherwise two crossed ones.
 * changing: the list is written again as the eye moves.
 */
export function createPictures(map, most, { sway, lit, sunDir }, { facing = false, changing = false, soft = false } = {}) {
  const g = squares(facing ? 1 : 2);
  const place = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
  const more = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
  if (changing) for (const a of [place, more]) a.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('place', place);
  g.setAttribute('more', more);

  const at = attribute('place', 'vec4'),
    own = attribute('more', 'vec3'),
    kind = int(own.y.add(0.5)),
    size = sizes.element(kind);
  const bush = varying(bushy.element(kind)),
    tree = varying(woody.element(kind)),
    cell = cells.element(kind),
    p = positionGeometry;
  const toEye = cameraPosition.xz.sub(at.xz).normalize(),
    angle = own.x.add(p.z.mul(1.5708)),
    high = varying(p.y);
  const right = facing ? vec3(toEye.y, 0, toEye.x.negate()) : vec3(cos(angle), 0, sin(angle));
  const material = new THREE.MeshStandardNodeMaterial({
    name: facing ? 'river horizon plants' : 'river plants',
    side: THREE.DoubleSide,
    roughness: 0.85,
    alphaTest: 0.4,
  });
  material.positionNode = right
    .mul(p.x.mul(size.x).mul(at.w))
    .add(vec3(0, p.y.mul(size.y).mul(at.w), 0))
    .add(at.xyz)
    .add(sway(at.xyz, p.y.pow(1.7)));

  // every other plant is mirrored, so that few of them look alike
  const flip = own.x.mul(7).sin().greaterThan(0).select(p.x, p.x.negate());
  const uvs = varying(vec2(cell.x.add(flip.add(0.5).mul(cell.z)), cell.y.add(p.y.oneMinus().mul(cell.w))));
  const paint = texture(map, uvs),
    away = positionWorld.sub(cameraPosition);
  // thin canes would vanish in the smaller pictures, while the feet of bushes run together
  const thicker = smoothstep(10, 130, away.length())
    .mul(mix(1.5, 0.2, bush))
    .add(mix(1.1, 0.85, bush));
  material.opacityNode = paint.a.mul(thicker).mul(mix(1, smoothstep(-0.05, 0.22, p.y).mul(0.45).add(0.55), bush));
  // shadows do not look at opacityNode: without this every plant would cast a plain rectangle
  material.maskShadowNode = paint.a.greaterThan(0.3);

  // they face the eye, the sky and the sun at once, so that a thicket is shaded as one mass
  const flat = away.xz.normalize().negate(),
    turned = own.x.mul(3);
  const mass = vec3(flat.x.mul(0.5).add(sin(turned).mul(0.22)), 0.38, flat.y.mul(0.5).add(cos(turned).mul(0.22))).add(sunDir.mul(0.55));
  // a tree stands alone: its crown is lit as a ball, bright on the side of the sun and dark on the other
  const side = varying(p.x);
  const crown = vec3(right.x.mul(side), high.sub(0.4).mul(1.5), right.z.mul(side));
  const ball = crown.add(vec3(flat.x, 0, flat.y).mul(0.55)).add(sunDir.mul(0.3));
  material.normalNode = transformNormalToView(mix(mass, ball, tree).normalize());
  if (soft) {
    // far off, leaves are smaller than a pixel: a threshold that changes every frame turns them into soft edges over time
    const noise = interleavedGradientNoise(screenCoordinate.add(float(frameId.mod(32)).mul(5.588238)))
      .mul(0.8)
      .add(0.12);
    material.alphaTestNode = mix(float(0.4), noise, smoothstep(12, 45, away.length()));
  }
  lit(material, paint.rgb.mul(varying(own.z)), {
    high,
    through: mix(float(0.85), smoothstep(0.24, 0.42, high).mul(0.6), tree),
    deep: varying(size.x.mul(at.w)).mul(mix(0.8, 0.3, bush)),
    foot: mix(0.55, 0.16, bush),
  });
  const mesh = new THREE.Mesh(g, material);
  Object.assign(mesh, { frustumCulled: false, receiveShadow: !facing });
  g.instanceCount = 0;
  return {
    mesh,
    write(i, plant) {
      // one by one, because this runs for ten thousands of plants in a frame
      const a = place.array,
        b = more.array,
        j = i * 4,
        k = i * 3;
      a[j] = plant.x;
      a[j + 1] = plant.y;
      a[j + 2] = plant.z;
      a[j + 3] = plant.size;
      b[k] = plant.turn;
      b[k + 1] = plant.index;
      b[k + 2] = plant.tone;
    },
    /** Sends the first `n` plants to the graphics card. */
    done(n) {
      g.instanceCount = n;
      for (const a of [place, more]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * a.itemSize);
        a.needsUpdate = true;
      }
    },
  };
}

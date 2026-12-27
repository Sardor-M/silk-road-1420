import * as THREE from 'three/webgpu';
import {
  attribute,
  cameraViewMatrix,
  cos,
  cross,
  float,
  frontFacing,
  max,
  mix,
  normalLocal,
  normalWorldGeometry,
  positionLocal,
  positionWorld,
  select,
  sin,
  smoothstep,
  specularColor,
  specularColorBlended,
  specularF90,
  texture,
  time,
  transformDirection,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { createBedMap, createNearMap } from './textures.js';
import { dress } from './dressed.js';
import { createStone, strat } from './stone.js';
import { createSoil } from './soil.js';
import { dice } from './tiling.js';
import { cutOnce } from '../../../nature/lit.js';

const CutRock = cutOnce(THREE.MeshStandardNodeMaterial);

/** Turns a vector by a quaternion. */
const turn = (v, q) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));

/** Dry stone and dust have no smooth surface, so they must not gleam at the edges under a low sun. */
function matte(material, edge, straight = 0.04) {
  const setup = material.setupSpecular;
  material.setupSpecular = function (builder) {
    setup.call(this, builder);
    specularF90.assign(edge);
    specularColor.assign(vec3(straight));
    specularColorBlended.assign(vec3(straight));
  };
}

export function createMaterials({ tex, maps, light, quality }) {
  const nearMap = createNearMap(maps),
    { near } = maps;
  const stone = createStone({ tex, bedMap: createBedMap(maps.beds), quality });
  // a clear dawn sky is deep blue, but the eye takes much of that for white
  const zenith = mix(light.zenith, vec3(light.zenith.dot(vec3(0.25, 0.5, 0.25))), 0.66).mul(1.3);

  /** Light in the shade: blue from the strip of sky above, gold thrown back by sunny rock. */
  const shadeLight = (open, shut) => zenith.mul(open.mul(1.7)).add(light.bounceAt(positionWorld)).mul(shut);

  /** Metres from the rocks, the road and the water, and the thickness of the rubble. */
  const nearAt = (p) => texture(nearMap, p.xz.sub(vec2(near.x0, near.z0)).div(near.step).add(0.5).div(vec2(near.nx, near.nz))).level(0);
  /** Past the end of the map the last row would be smeared over the hills: there is no brook there. */
  const brookAt = (p, read = nearAt(p).mul(255)) => max(read.b.sub(40).div(20), p.z.sub(near.z0 + (near.nz - 1) * near.step));

  function finish(material, skin, { cave, open, normal }) {
    const shut = cave.mul(skin.get('hollow'));
    material.colorNode = skin.get('color');
    material.roughnessNode = skin.get('roughness');
    material.normalNode = transformDirection(normal, cameraViewMatrix);
    material.aoNode = shut.mul(open.mul(0.9).add(0.04)).min(1);
    material.emissiveNode = skin.get('color').mul(shadeLight(open, shut));
    return material;
  }

  /** share: for rock that changes to another degree of detail, the dots it takes: a share from below, or, negative, from above. */
  function rockMaterial(share) {
    // the inside is drawn too, in soft shade and without any sun, so that a crack never opens on the sky behind it
    const m = new (share ? CutRock : THREE.MeshStandardNodeMaterial)({
      metalness: 0,
      side: THREE.DoubleSide,
      shadowSide: THREE.BackSide,
    });
    if (share) {
      const chance = dice(quality.temporal);
      m.maskNode = select(share.greaterThan(0), chance.lessThan(share), chance.greaterThanEqual(share.add(1)));
      m.maskShadowNode = share.lessThan(2);
    }
    matte(m, 0.25);
    const baked = attribute('light', 'vec4'),
      n = normalWorldGeometry.normalize();
    const above = max(positionWorld.y.sub(light.floorAt(positionWorld)), 0);
    const wet = smoothstep(0.75, 0, brookAt(positionWorld).add(above.mul(1.1)));
    const skin = stone({ p: positionWorld, n, q: strat(positionWorld), up: n.y, wet });
    finish(m, skin, { cave: baked.x.mul(0.85).add(0.15), open: baked.y, normal: skin.get('normal') });
    m.colorNode = m.colorNode.mul(select(frontFacing, float(1), 0.03));
    m.emissiveNode = select(frontFacing, m.emissiveNode, skin.get('color').mul(shadeLight(float(0.4), float(0.6))));
    return m;
  }

  function dressedMaterial() {
    const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
    matte(m, 0.25);
    const n = normalWorldGeometry.normalize();
    const skin = dress(stone({ p: positionWorld, n, q: strat(positionWorld), up: n.y }), tex.blots, n);
    return finish(m, skin, { cave: float(1), open: light.skyAt(positionWorld), normal: skin.get('normal') });
  }

  /** Loose blocks keep the grain they had before they fell. rest: place in the block; spin: how it lies. */
  function blockMaterial() {
    const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
    matte(m, 0.25);
    const rest = attribute('rest', 'vec3'),
      spin = attribute('spin', 'vec4'),
      n = normalWorldGeometry.normalize();
    const before = turn(n, vec4(spin.xyz.negate(), spin.w)).normalize();
    const skin = stone({ p: rest, n: before, q: rest.y, up: n.y, loose: true });
    const low = smoothstep(0.0, 0.5, attribute('high', 'float')).mul(0.4).add(0.6);
    return finish(m, skin, { cave: low, open: light.skyAt(positionWorld), normal: turn(skin.get('normal'), spin) });
  }

  function groundMaterial() {
    const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
    matte(m, 0.14);
    const skin = createSoil({ tex, nearAt, brookAt, quality });
    return finish(m, skin, { cave: float(1), open: light.skyAt(positionWorld), normal: skin.get('normal') });
  }

  /**
   * Wild animals, with their colour in the corners. nod: how far a corner sways, and when. neck: the point a head turns
   * about, and how far a corner goes with it.
   */
  function hideMaterial() {
    const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.95 });
    matte(m, 0.2);
    const nod = attribute('nod', 'vec2'),
      neck = attribute('neck', 'vec4'),
      tint = attribute('color', 'vec3');
    const open = light.skyAt(positionWorld);
    const slow = sin(time.mul(0.7).add(nod.y))
      .mul(0.6)
      .add(sin(time.mul(2.3).add(nod.y.mul(2))).mul(0.25));
    // an ibex looks one way for a while, then the other
    const look = smoothstep(-0.3, 0.3, sin(time.mul(0.45).add(nod.y)))
        .mul(1.7)
        .sub(0.85)
        .mul(neck.w),
      c = cos(look),
      s = sin(look);
    const about = (v) => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
    m.positionNode = about(positionLocal.sub(neck.xyz))
      .add(neck.xyz)
      .add(vec3(0.02, 0.035, 0.01).mul(nod.x).mul(slow));
    m.normalNode = transformDirection(varying(about(normalLocal)), cameraViewMatrix);
    m.colorNode = tint;
    m.aoNode = open.mul(0.9).add(0.04).min(1);
    m.emissiveNode = tint.mul(shadeLight(open, float(0.9)));
    return m;
  }

  return {
    rock: rockMaterial(),
    changingRock: rockMaterial(uniform(1).onObjectUpdate(({ object }) => object.userData.share)),
    dressed: dressedMaterial(),
    block: blockMaterial(),
    ground: groundMaterial(),
    hide: hideMaterial(),
    brookAt,
    shadeLight,
  };
}

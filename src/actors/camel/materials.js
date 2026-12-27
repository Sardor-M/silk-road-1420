import * as THREE from 'three/webgpu';
import {
  Fn,
  attribute,
  dot,
  min,
  mix,
  normalMap,
  normalViewGeometry,
  positionViewDirection,
  smoothstep,
  texture,
  uv,
  vec4,
  vertexColor,
} from 'three/tsl';

const URL = 'models/camel-';
export const BRIGHTEST = 1.6; // factors kept in vertex colours are divided by this, so that a pale coat fits in a byte

/** All pictures the camels share. */
export async function loadTextures(assets) {
  const get = (name, kind, repeat = false) => assets.texture(`${URL}${name}.webp`, { kind, repeat, large: true });
  const set = async (name) => {
    const [color, normal, orm] = await Promise.all([
      get(name, 'color'),
      get(name.replace('color', '') + (name === 'color' ? 'normal' : '-normal'), 'data'),
      get(name === 'color' ? 'orm' : `${name}-orm`, 'data'),
    ]);
    return { color, normal, orm };
  };
  const [skin, tack, rider, locks, fuzz] = await Promise.all([
    set('color'),
    set('tack'),
    set('rider'),
    get('locks', 'data'),
    get('fuzz', 'data', true),
  ]);
  return { skin, tack, rider, locks, fuzz };
}

/** Skin, tack or clothes: colour, normal, and occlusion + roughness + metalness in one picture. `varied`: times a factor per point. */
export function paintedMaterial({ color, normal, orm }, { varied = false, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ side });
  const o = texture(orm);
  m.colorNode = varied ? texture(color).rgb.mul(vertexColor().rgb).mul(BRIGHTEST) : texture(color);
  m.normalNode = normalMap(texture(normal));
  m.aoNode = o.r.mul(0.7).add(0.3); // the scene adds shading in corners of its own
  m.roughnessNode = o.g;
  m.metalnessNode = o.b;
  return m;
}

/** sRGB numbers kept in vertex colours, turned into light. */
const tint = () => {
  const c = vertexColor();
  return c.rgb.pow(2.2);
};

/**
 * Both faces of a strip are lit like the coat around it. Normals that point away from the
 * viewer are bent back to the edge, because the lighting model turns them black.
 */
const coatNormal = Fn(() => {
  const n = normalViewGeometry,
    v = positionViewDirection;
  return n.sub(v.mul(min(dot(n, v).sub(0.12), 0))).normalize();
});

/** Curved strips with painted locks. The alpha of the vertex colour runs from root (0) to tip (1). */
export function locksMaterial(picture) {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.92, metalness: 0, alphaHash: true });
  const lock = texture(picture);
  const along = vertexColor().a;
  const shade = lock.r.mul(1.25).mul(mix(0.55, 1.12, smoothstep(0, 0.6, along)));
  m.colorNode = vec4(tint().mul(shade), lock.a);
  m.normalNode = coatNormal();
  return m;
}

/** Stacked copies of the skin; each keeps only the hairs that reach its height. */
export function fuzzMaterial(picture) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  const hair = texture(picture, uv().mul(4.2));
  const level = attribute('level', 'float');
  const long = smoothstep(0.02, 0.22, vertexColor().a); // where the coat gets short it thins out and takes the colour of the skin
  m.maskNode = hair.r.greaterThan(level.add(long.oneMinus().mul(0.8)));
  const tone = mix(0.82, 1.16, hair.b).mul(mix(0.9, 1.1, hair.g));
  m.colorNode = vec4(tint().mul(mix(1, tone.mul(mix(0.8, 1.18, level)), long)), 1);
  return m;
}

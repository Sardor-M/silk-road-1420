import * as THREE from 'three/webgpu';
import {
  Fn,
  attribute,
  varyingProperty,
  positionPrevious,
  positionGeometry,
  positionView,
  uv,
  texture,
  textureLoad,
  float,
  int,
  ivec2,
  vec2,
  vec3,
  dot,
  fract,
  floor,
  sin,
  mix,
  max,
  normalize,
  cross,
  sign,
  dFdx,
  dFdy,
  select,
  step,
  smoothstep,
  fwidth,
  transformNormalToView,
  mx_noise_float,
  specularF90,
} from 'three/tsl';
import { PLANT } from '../tiles.js';

/** Bones are three texels wide; the lower half of the picture holds the frame before. */
export const BONE_TEXELS = 3;

/** 1 for wool, which stands in curls instead of lying along the body. The model marks it by its roughness. */
const woolly = (roughness) => smoothstep(0.96, 0.995, roughness);
const hash = (p) => fract(sin(dot(p, vec3(127.1, 311.7, 74.7))).mul(43758.5453));

/**
 * Skin, feathers and fur of all animals. Each animal has who = (row in the pose picture, brightness, warmth, layer of fur).
 * With `fur` the same skin is drawn again a little further out each time, with fewer and fewer hairs.
 */
export function createAnimalMaterial({ pose, most, tiles, fur = false, light = null, haze = null }) {
  const material = new THREE.MeshStandardNodeMaterial({ metalness: 0, side: THREE.DoubleSide });
  const who = attribute('who', 'vec4'),
    skin = attribute('skin', 'vec4'),
    tint = attribute('tint', 'vec4');
  const vNormal = varyingProperty('vec3', 'vAnimalNormal'),
    vRest = varyingProperty('vec3', 'vAnimalRest');
  const vWho = varyingProperty('vec4', 'vAnimalWho'),
    vHair = varyingProperty('float', 'vAnimalHair');

  const bones = (bone, row) => [0, 1, 2].map((i) => textureLoad(pose, ivec2(bone.mul(BONE_TEXELS).add(i), row)));
  const place = (p, row) => {
    const a = bones(int(skin.x.add(0.5)), row),
      b = bones(int(skin.y.add(0.5)), row);
    return a.map((r, i) => mix(b[i], r, skin.z).toVar()).map((r) => dot(r.xyz, p).add(r.w));
  };

  material.positionNode = Fn((builder) => {
    const row = int(who.x.add(0.5)),
      n = attribute('normal', 'vec3');
    const p = positionGeometry.toVar();
    const hang = woolly(tint.a).mul(-0.7).add(1);
    if (fur)
      p.addAssign(
        n
          .add(vec3(0, -0.55, -0.35).mul(who.w).mul(hang))
          .mul(skin.w)
          .mul(who.w),
      );
    const a = bones(int(skin.x.add(0.5)), row),
      b = bones(int(skin.y.add(0.5)), row),
      m = a.map((r, i) => mix(b[i], r, skin.z).toVar());
    vNormal.assign(vec3(dot(m[0].xyz, n), dot(m[1].xyz, n), dot(m[2].xyz, n)));
    vRest.assign(positionGeometry);
    vWho.assign(who);
    vHair.assign(skin.w);
    if (builder.needsPreviousData?.()) positionPrevious.assign(vec3(...place(p, row.add(most))));
    return vec3(...m.map((r) => dot(r.xyz, p).add(r.w)));
  })();

  const card = step(-0.0001, uv().x),
    at = vec2(uv().x, uv().y.oneMinus());
  const feather = texture(tiles.color, at).depth(PLANT.feathers).toVar(),
    slope = texture(tiles.slope, at).depth(PLANT.feathers).rg;
  const isCard = card.greaterThan(0.5),
    isFur = vHair.greaterThan(0.0005);
  // hairs finer than a pixel would flicker as light flecks on animals far away
  const close = fwidth(vRest).length().mul(70).oneMinus().clamp();
  // short hair lies along the body, so its grain is stretched from head to tail
  const wool = woolly(tint.a).toVar(),
    isWool = wool.greaterThan(0.5);
  const fine = mx_noise_float(vRest.mul(select(isWool, vec3(118, 118, 118), vec3(260, 170, 38)))).toVar();
  const broad = mx_noise_float(vRest.mul(select(isWool, vec3(46, 46, 46), vec3(90, 60, 22)))).toVar();
  const strand = fine.add(broad).mul(0.5).mul(close).toVar();
  // round curls with creases between them, 0..1
  const curl = broad.abs().mul(2.2).min(1).sqrt().mul(0.7).add(fine.abs().mul(0.9).min(0.4)).toVar();
  const curlSeen = wool.mul(fwidth(vRest).length().mul(28).oneMinus().clamp()).toVar();
  const down = mx_noise_float(vRest.mul(vec3(520, 520, 130)))
    .mul(close)
    .toVar();
  // rows of small body feathers, drawn from their length, which the solid parts of a bird keep in uv.y
  const long = uv().y.mul(0.1).max(0.0005);
  const row = vRest.z.negate().add(vRest.y.mul(0.35)).div(long);
  const col = vRest.x.abs().add(vRest.y.mul(0.8)).div(long);
  const side = fract(col.add(floor(row).mul(0.5))).sub(0.5),
    tip = fract(row).sub(side.mul(side).mul(1.6)).toVar();
  const rows = step(0.001, uv().y).mul(isCard.select(0, 1)).mul(fwidth(row).mul(1.6).oneMinus().clamp()).toVar();
  const plume = mix(
    1,
    smoothstep(0.62, 0.98, tip)
      .mul(-0.24)
      .add(smoothstep(0.1, 0.6, tip).mul(0.16))
      .add(smoothstep(0, 0.12, tip.abs()).mul(0.12))
      .add(0.82),
    rows,
  );
  const hairs = select(isCard, feather.r.mul(1.45), select(isFur, strand.mul(0.34).add(1), strand.add(down).mul(0.09).add(1).mul(plume)));
  const grain = mix(hairs, curl.mul(0.42).add(down.mul(0.26)).add(0.7), curlSeen);
  const warm = mix(vec3(0.94, 0.98, 1.05), vec3(1.1, 0.99, 0.86), vWho.z);
  const depth = fur ? mix(vWho.w.mul(0.62).add(0.55), vWho.w.mul(0.3).add(0.8), wool) : float(1);
  const color = tint.rgb.mul(grain).mul(vWho.y).mul(warm).mul(depth);
  material.colorNode = color;
  material.roughnessNode = tint.a.clamp(0.08, 1);
  if (light) material.aoNode = light;
  if (fur) {
    const cell = vRest.mul(vec3(620, 620, 420)),
      id = floor(cell),
      inside = fract(cell).sub(0.5).length();
    const hair = hash(id)
      .greaterThan(vWho.w.mul(0.92))
      .and(inside.lessThan(mix(0.8, 0.34, vWho.w)));
    // each curl is a tuft of threads of uneven length, thinner towards their ends
    const reach = curl.mul(0.8).add(hash(id).mul(0.55)).sub(0.12);
    const lock = reach.greaterThan(vWho.w).and(inside.lessThan(mix(0.95, 0.42, vWho.w)));
    material.maskNode = isFur.and(select(isWool, lock, hair));
  } else {
    material.maskNode = isCard.not().or(feather.a.greaterThan(0.3));
    material.maskShadowNode = isCard.not().or(texture(tiles.color, at).depth(PLANT.feathers).a.greaterThan(0.3));
  }

  material.normalNode = Fn(() => {
    const flat = transformNormalToView(vNormal).normalize(),
      back = isCard.and(dot(flat, positionView).greaterThan(0));
    const bend = select(
      isCard,
      vec3(slope.mul(2).sub(1).mul(0.35), 0),
      vec3(strand, down, strand.negate()).mul(select(isFur, 0.22, 0.12)),
    ).add(vec3(0, 0.3, -0.5).mul(tip.sub(0.4)).mul(rows).mul(0.35));
    const bent = vNormal.normalize().add(fur ? bend : bend.mul(wool.oneMinus()));
    const smooth = transformNormalToView(bent)
      .mul(select(back, -1, 1))
      .normalize();
    // the slope of the curls, measured on the screen
    const px = dFdx(positionView),
      py = dFdy(positionView),
      a = cross(py, smooth),
      b = cross(smooth, px),
      area = dot(px, a);
    const slant = a
      .mul(dFdx(curl))
      .add(b.mul(dFdy(curl)))
      .mul(sign(area))
      .mul(curlSeen)
      .mul(0.0045);
    return normalize(smooth.mul(area.abs().max(1e-12)).sub(slant));
  })();
  const setupSpecular = material.setupSpecular;
  material.setupSpecular = function (builder) {
    setupSpecular.call(this, builder);
    specularF90.assign(max(tint.a.oneMinus(), 0.12));
  };
  haze?.apply(material);
  return material;
}

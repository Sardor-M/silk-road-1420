import * as THREE from 'three/webgpu';
import {
  Fn,
  attribute,
  varying,
  varyingProperty,
  positionPrevious,
  positionGeometry,
  positionView,
  positionWorld,
  normalView,
  uv,
  texture,
  transformNormalToView,
  float,
  int,
  vec2,
  vec3,
  sin,
  cos,
  mix,
  max,
  min,
  pow,
  dot,
  normalize,
  cross,
  select,
  smoothstep,
  step,
  clamp,
  fract,
  floor,
  dFdx,
  dFdy,
  fwidth,
  specularColor,
  specularColorBlended,
  specularF90,
} from 'three/tsl';
import { air, gust, tremble, downwind } from '../air.js';
import { FIRST_BARK, FIRST_BOUGH, PLANT } from '../tiles.js';
import { BOUGHS, FAR, PAIRS, SHADE, THIN } from './detail.js';

/** Share of its pieces that a vine or a reed puts into the shadow maps. Those few are drawn larger, so the shade stays as deep. */
const SHADOW_SHARE = 0.11;
/** Low roofs of leaves throw shadows that one stands in and looks at; they keep more. */
const ROOF = 4,
  ROOF_SHARE = 0.5;
const TAU = Math.PI * 2;

/** Sunlight that passes through a leaf leaves on the other side, brightest when looking toward the sun. */
class LeafLighting extends THREE.PhysicalLightingModel {
  constructor(through) {
    super();
    this.through = through;
  }

  direct(input, builder) {
    super.direct(input, builder);
    const { lightDirection, lightColor, reflectedLight } = input;
    const facing = dot(normalView, lightDirection),
      behind = facing.negate().clamp(0, 1);
    // a crown has no hard edge between light and shade: leaves beyond it still catch some sun
    const around = facing.add(0.5).div(1.5).clamp(0, 1).sub(facing.clamp(0, 1));
    const toward = pow(dot(normalize(positionView), lightDirection).clamp(0, 1), 5);
    const share = behind.mul(0.8).add(toward.mul(0.45)).add(around.mul(0.5)).add(0.05);
    reflectedLight.directDiffuse.addAssign(this.through.mul(lightColor).mul(share).mul(0.3183));
  }
}

class PlantMaterial extends THREE.MeshStandardNodeMaterial {
  setupLightingModel() {
    return new LeafLighting(this.throughNode);
  }
  /** Thousands of crossing cards would otherwise add up to a white rim round every crown. */
  setupSpecular() {
    specularColor.assign(vec3(0.014));
    specularColorBlended.assign(vec3(0.014));
    specularF90.assign(0.05);
  }
}

/**
 * Draws every plant: bark, twigs, leaves, blades, fruit. Corners carry
 *   anchor = the point where the piece holds on, and its rank: pieces with a high rank go first with distance
 *   traits  = tile, light reaching it (0..1), looseness in the wind, phase
 * and each plant has place = (x, y, z, turn) and look = (scale, height, tint, share). A share above 0 is how many
 * pieces it may show; below 0 it is the distance in metres at which a small plant is gone; above 1 the plant is a tree with
 * so many leaves more than one. See detail.js for sprays and boughs. Several shapes can share one
 * geometry: whole numbers added to a rank, and whole turns added to a plant's turn, say which shape belongs to which plant.
 */
export function createPlantMaterial(tiles, { reach = 7, tint = null, light = null, haze = null } = {}) {
  const material = new PlantMaterial({ side: THREE.DoubleSide, metalness: 0 });
  const place = attribute('place', 'vec4'),
    look = attribute('look', 'vec4');
  const anchor = attribute('anchor', 'vec4'),
    traits = attribute('traits', 'vec4');
  const vNormal = varyingProperty('vec3', 'vPlantNormal'),
    vTrait = varying(traits),
    vShift = varyingProperty('vec3', 'vPlantShift');
  const isLeaf = step(traits.x, FIRST_BARK - 0.5);

  const turned = (v) => {
    const s = sin(place.w),
      c = cos(place.w);
    return vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
  };

  const isTree = look.w.greaterThan(1),
    isBough = isLeaf.mul(step(FIRST_BOUGH - 0.5, traits.x));
  /** Numbers of its own for every tree, from where it stands. */
  const own = (k) => fract(sin(dot(place.xz, vec2(12.9898, 78.233)).add(k * 17.31)).mul(43758.5453));

  /** 0..1: how much of a piece of a tree is there. `detail` is the share that the distance leaves. */
  const treePiece = (detail, rank, inShadow) => {
    const full = look.w.sub(1).mul(select(own(1).greaterThan(0.93), 0.4, own(2).mul(0.2).add(0.8)));
    const sprays = detail
        .sub(FAR)
        .div(1 - FAR)
        .clamp(0, 1),
      second = detail
        .sub(PAIRS[1])
        .div(PAIRS[0] - PAIRS[1])
        .clamp(0, 1);
    const boughs = min(detail.div(THIN).min(1).add(second).mul(0.5), inShadow ? SHADE : 1);
    const order = mix(rank.sub(FAR).div(1 - FAR), rank.div(FAR), isBough),
      shown = mix(sprays, boughs, isBough).mul(full);
    const come = inShadow ? isBough : mix(1, smoothstep(BOUGHS[0], BOUGHS[1], detail), isBough);
    // in some trees one side has died and stands bare
    const at = anchor.xyz
      .mul(look.x)
      .div(look.y)
      .sub(vec3(0, 0.55, 0))
      .mul(vec3(2.2, 1.6, 2.2))
      .normalize();
    const side = own(3).mul(TAU),
      lost = dot(at, vec3(cos(side), 0.35, sin(side)).normalize()).add(sin(traits.w.mul(5)).mul(0.08));
    const alive = select(own(4).lessThan(0.3), smoothstep(0.86, 0.74, lost), 1);
    const leaves = clamp(shown.sub(order).div(shown.mul(0.2).add(0.02)).add(step(0.999, shown)), 0, 1)
      .mul(come)
      .mul(alive);
    const larger = mix(sprays.mul(-0.25).add(1.25), pow(boughs.max(0.03), -0.38), isBough).mul(pow(full, -0.2));
    const wood = clamp(detail.sub(rank).div(detail.mul(0.25).add(0.02)).add(step(0.999, detail)), 0, 1);
    return mix(wood, leaves.mul(larger), isLeaf);
  };

  const grow = (inShadow) =>
    Fn((builder) => {
      const height = look.y,
        away = air.eye.sub(place.xyz.add(vec3(0, height.mul(0.5), 0))).length();
      const small = look.w.lessThan(0),
        detail = min(pow(height.mul(reach).div(max(away, 0.01)), 1.35), 1).toVar();
      const whole = detail.mul(look.w),
        most = inShadow ? min(whole, mix(ROOF_SHARE, SHADOW_SHARE, step(ROOF, height))) : whole;
      const rank = fract(anchor.w).toVar(),
        form = floor(place.w.div(TAU)),
        mine = step(floor(anchor.w).sub(form).abs(), 0.5);
      // stands of reeds lose their single stalks early and keep the pictures between them
      const single = select(height.greaterThan(1), max(detail, 0.35), 1);
      const edge = min(smoothstep(1, 0.45, away.div(look.w.negate().max(0.01))), single);
      const kept = select(small, edge, most).toVar();
      // pieces shrink away one by one, and those that stay grow to fill the gaps
      const stays = clamp(kept.sub(rank).div(kept.mul(0.25).add(0.02)).add(step(0.999, kept)), 0, 1);
      const fill = select(small, 1, mix(1, clamp(pow(max(kept, 0.02), -0.42), 1, 4), isLeaf));
      const present = select(isTree, treePiece(detail, rank, inShadow), stays.mul(fill)).mul(mine);
      const offset = positionGeometry.sub(anchor.xyz).mul(present).toVar();
      const base = turned(anchor.xyz.mul(mine).add(offset)).mul(look.x).toVar();
      const lift = clamp(base.y.div(height), 0, 1.2).toVar();
      // no two trees are equally wide or stand equally straight
      const tilt = own(5).mul(TAU),
        width = select(isTree, own(6).mul(0.3).add(0.86), 1);
      const lean = select(isTree, own(7).mul(own(7)).mul(0.13).mul(height), 0).mul(pow(lift, 1.3));
      base.assign(vec3(base.x.mul(width).add(cos(tilt).mul(lean)), base.y, base.z.mul(width).add(sin(tilt).mul(lean))));
      const phase = traits.w.add(place.x.mul(1.7)).add(place.z);

      const at = (moment) => {
        const world = base.add(place.xyz),
          blow = gust(world, moment);
        const bent = downwind(blow.mul(lift).mul(lift).mul(height).mul(0.011));
        const slack = traits.z.mul(blow);
        const swing = vec2(sin(moment.time.mul(1.9).add(phase)), sin(moment.time.mul(2.3).add(phase.mul(1.3))))
          .mul(0.035)
          .add(downwind(0.05))
          .mul(offset.length().add(0.4));
        const shiver = tremble(phase, moment).mul(offset.length().min(0.5)).mul(slack).mul(0.042);
        return world.add(vec3(bent.x.add(swing.x.mul(slack)), 0, bent.y.add(swing.y.mul(slack)))).add(shiver);
      };
      // colour, brightness, and how deep the sun reaches into the crown
      vShift.assign(
        vec3(
          look.z.add(select(isTree, own(8).sub(0.5).mul(0.8), 0)),
          select(isTree, own(9).mul(0.26).add(0.88), 1),
          isLeaf.mul(select(isTree, 0.95, height.mul(0.12).min(0.3))),
        ),
      );
      vNormal.assign(turned(attribute('normal', 'vec3')));
      if (builder.needsPreviousData?.()) positionPrevious.assign(at(air.before));
      return at(air.now);
    })();
  material.positionNode = grow(false);
  material.castShadowPositionNode = grow(true);

  const layer = int(vTrait.x.add(0.5)),
    at = vec2(uv().x, uv().y.oneMinus());
  const paint = texture(tiles.color, at).depth(layer).toVar(),
    slope = texture(tiles.slope, at).depth(layer).rg;
  // bark seen from an arm's length needs a second, finer grain
  const close = at.mul(vec2(4, 3.3)).add(0.37);
  const grain = texture(tiles.color, close).depth(layer).a;
  const notch = texture(tiles.slope, close).depth(layer).rg.sub(0.5);
  const leafy = step(vTrait.x, FIRST_BARK - 0.5),
    shade = vTrait.y;
  // distant copies of a leaf picture grow thin; this keeps their coverage
  const blur = max(fwidth(uv().x), fwidth(uv().y)).mul(512).max(1).log2().toVar();
  // a card seen from its edge is a streak, not a leaf
  const edgeOn = cross(dFdx(positionView), dFdy(positionView)).normalize().dot(positionView.normalize()).abs();
  const thinning = blur.mul(select(vTrait.x.greaterThan(FIRST_BOUGH - 0.5), 0.05, 0.13)).add(1);
  const solid = select(leafy.greaterThan(0.5), paint.a.mul(smoothstep(0.03, 0.3, edgeOn)).mul(thinning), 1);
  material.maskNode = solid.greaterThan(0.45);
  material.maskShadowNode = select(vTrait.x.lessThan(FIRST_BARK - 0.5), texture(tiles.color, at).depth(layer).a, 1).greaterThan(0.38);

  // neighbouring sprays differ in age: most are a little darker or lighter, a few turn yellow
  const age = fract(vTrait.w.mul(7.31)),
    hue = vShift.x
      .add(age.sub(0.5).mul(0.9))
      .add(smoothstep(0.93, 1, age).mul(0.6))
      .clamp(-1, 1);
  const varied = paint.rgb
    .mul(mix(vec3(1), vec3(1.16, 1.02, 0.72), max(hue, 0)))
    .mul(mix(vec3(1), vec3(0.78, 0.88, 0.92), max(hue.negate(), 0)));
  const wood = paint.rgb
    .mul(smoothstep(0.1, 0.62, paint.a).mul(0.4).add(0.6))
    .mul(grain.mul(0.7).add(0.68))
    .mul(vShift.x.mul(0.3).add(1));
  const body = mix(wood, varied.mul(age.mul(0.28).add(0.86)).mul(vShift.y), leafy)
    .mul(shade.mul(0.42).add(0.58))
    .toVar();
  material.colorNode = tint ? tint(body) : body;
  const thick = vTrait.x.greaterThan(PLANT.feathers - 0.5).and(vTrait.x.lessThan(FIRST_BOUGH - 0.5));
  // a bough stands for many leaves behind each other, so less light comes through it than through one spray
  const layers = select(vTrait.x.greaterThan(FIRST_BOUGH - 0.5), vec3(0.62, 0.6, 0.85), vec3(1));
  const passes = varied.mul(vec3(1.25, 1.18, 0.42)).mul(layers);
  material.throughNode = passes
    .mul(shade.mul(0.75).add(0.25))
    .mul(leafy)
    .mul(select(thick, 0, 1));
  const open = shade.mul(0.6).add(0.4);
  material.aoNode = light ? open.mul(light) : open;
  // sunlight filters into the outer leaves instead of stopping at the first
  material.receivedShadowPositionNode = positionWorld.add(air.sun.mul(vShift.z).mul(fract(vTrait.w.mul(3.7)).mul(0.6).add(0.4)));
  material.roughnessNode = mix(float(0.92), mix(0.58, 0.9, blur.mul(0.5).clamp()), leafy);

  material.normalNode = Fn(() => {
    const soft = transformNormalToView(vNormal).normalize().toVar();
    // the frame of the picture on this very triangle, seen from the side that faces the eye
    const px = dFdx(positionView),
      py = dFdy(positionView),
      tx = dFdx(at),
      ty = dFdy(at);
    const raw = cross(px, py).normalize().toVar(),
      side = select(dot(raw, positionView).greaterThan(0), -1, 1).toVar();
    const face = raw.mul(side).toVar();
    const p1 = cross(py, face),
      p2 = cross(face, px);
    const t = p1.mul(tx.x).add(p2.mul(ty.x)),
      b = p1.mul(tx.y).add(p2.mul(ty.y));
    const k = max(dot(t, t), dot(b, b)).max(1e-20).inverseSqrt().mul(side);
    const s = slope.mul(2).sub(1).add(notch.mul(leafy.oneMinus()).mul(0.9)).clamp(-0.95, 0.95);
    const z = dot(s, s).oneMinus().max(0.06).sqrt();
    const relief = t.mul(k).mul(s.x).sub(b.mul(k).mul(s.y));
    const roundness = blur.mul(0.5).add(select(vTrait.x.greaterThan(FIRST_BOUGH - 0.5), 2.0, 1.4));
    const leaf = normalize(relief.add(face.mul(z)).normalize().add(soft.mul(roundness)));
    const wooden = normalize(relief.mul(1.25).add(soft.mul(z)));
    return mix(wooden, leaf, leafy).normalize();
  })();
  haze?.apply(material);
  return material;
}

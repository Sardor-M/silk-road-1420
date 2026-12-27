import * as THREE from 'three/webgpu';
import {
  Fn,
  If,
  Discard,
  vec2,
  vec3,
  float,
  texture,
  mix,
  smoothstep,
  abs,
  sign,
  sin,
  cos,
  atan,
  fract,
  floor,
  select,
  step,
  length,
  dot,
  max,
  sqrt,
  dFdx,
  dFdy,
  normalView,
  positionViewDirection,
  positionView,
  normalWorld,
  property,
} from 'three/tsl';
import { LAYER, creased, dyed, finishOf, folded, paintOf, tilt, viewNormal } from './material.js';

const HEM = 0.06; // metres from an edge that the marks of a cloth cover, as in tools/people/mesh.py
const PORES = 0.034,
  CREASED = 0.55,
  YARN = 0.03; // metres of one repeat

/** Skin lets light in: it bleeds past the edge of the shade, red first. Cloth has a nap that catches light along its outline. */
class PersonLighting extends THREE.PhysicalLightingModel {
  constructor({ bleed, nap }) {
    super();
    Object.assign(this, { bleed, nap });
  }

  direct(input, builder) {
    super.direct(input, builder);
    const facing = normalView.dot(input.lightDirection),
      { directDiffuse } = input.reflectedLight;
    const past = max(facing.add(0.32), 0).div(1.32).sub(max(facing, 0)).max(0);
    const outline = normalView.dot(positionViewDirection).abs().oneMinus().max(0).pow(3).mul(facing.add(0.25).max(0));
    directDiffuse.addAssign(input.lightColor.mul(this.bleed.mul(past).add(this.nap.mul(outline))).mul(0.3183));
  }
}

class PersonMaterial extends THREE.MeshStandardNodeMaterial {
  setupLightingModel() {
    return new PersonLighting(this);
  }
}

/** People within a few steps: pores, wet eyes that look somewhere, hems with stitches, yarn. */
export function createPortrait({ body, source, tables, looks, cloth, faces, street }) {
  const { seen, slotIs } = body;
  const sheet = (at, layer) => texture(cloth, at).depth(layer);
  const roughness = property('float', 'personRoughness'),
    bleed = property('vec3', 'personBleed'),
    nap = property('vec3', 'personNap');
  const isSkin = () => slotIs('face').or(slotIs('skin'));
  const isHair = () => slotIs('hair').or(slotIs('fur'));
  const isCloth = () => isSkin().or(isHair()).or(slotIs('eye')).or(slotIs('teeth')).not();

  /** Metres of skin: wound round the head, or over the hand as it hangs. */
  const skinUv = () => select(slotIs('face'), seen.cloth.xy.mul(vec2(0.628, 0.24)), seen.rest.zy).div(PORES);
  const fromEdge = () => seen.marks.x.oneMinus().mul(HEM);
  /** Dashes along a hem: 1 on the thread. */
  const stitches = (edge) => {
    const run = seen.cloth.x.add(seen.cloth.y).div(0.0062);
    const grown = step(0.82, body.extra(1).y); // the narrow trims of children are left plain
    return smoothstep(0.0011, 0.0005, abs(edge.sub(0.0075)))
      .mul(step(0.34, fract(run)))
      .mul(step(0.01, seen.marks.x))
      .mul(grown);
  };

  function eye(colour, tint) {
    const gaze = body.extra(2),
      at = seen.cloth.xy;
    const ball = vec3(at, sqrt(max(float(1).sub(dot(at, at)), 0))).toVar();
    const yaw = gaze.x.sub(sign(seen.rest.x).mul(0.028)),
      pitch = gaze.y;
    const ahead = vec3(sin(yaw).mul(cos(pitch)), sin(pitch), cos(yaw).mul(cos(pitch))).toVar();
    const off = ball.sub(ahead).toVar(),
      r = length(off).toVar();
    const angle = atan(off.y, off.x).div(Math.PI * 2);
    const fibres = sheet(vec2(angle.mul(2), r.mul(0.9)), LAYER.hair).b;
    const iris = tint.mul(mix(float(0.8), float(2.6), fibres.mul(smoothstep(0.14, 0.34, r)))).toVar();
    iris.mulAssign(smoothstep(0.5, 0.4, r).mul(0.85).add(0.15));
    const veins = smoothstep(0.62, 0.9, sheet(at.mul(vec2(0.7, 1.9)), LAYER.crumple).b).mul(smoothstep(0.55, 0.95, abs(at.x)));
    const white = mix(vec3(0.5, 0.46, 0.42), vec3(0.47, 0.23, 0.18), veins.mul(0.45).add(smoothstep(0.72, 1.02, abs(at.x)).mul(0.5)));
    const drawn = mix(iris, white, smoothstep(0.47, 0.53, r)).toVar();
    drawn.assign(mix(vec3(0.003), drawn, smoothstep(0.165, 0.195, r)));
    // the lids and lashes keep the light off the upper part and the corners
    drawn.mulAssign(
      smoothstep(0.52, 0.12, at.y)
        .mul(0.62)
        .add(0.38)
        .mul(smoothstep(1.05, 0.6, abs(at.x)).mul(0.5).add(0.5)),
    );
    // whatever shows between closed lids passes for their edge
    const shut = smoothstep(0.55, 0.8, gaze.z);
    colour.assign(mix(drawn, body.look(looks, 0, 'skin').rgb.mul(vec3(0.62, 0.42, 0.36)), shut));
    roughness.assign(mix(float(0.07), float(0.6), shut));
  }

  function skin(colour, A, B, C) {
    const uv = skinUv().toVar(),
      pores = sheet(uv, LAYER.pores).toVar(),
      blotches = sheet(uv.mul(0.31), LAYER.pores).r;
    const blood = A.rgb.mul(vec3(0.95, 0.5, 0.46));
    const base = mix(A.rgb, blood, blotches.sub(0.35).max(0).mul(0.34)).toVar();
    base.mulAssign(pores.b.mul(0.2).add(0.87));
    const shine = float(0.62).toVar();
    If(slotIs('face'), () => {
      const { paint, front } = paintOf(body, faces, C.x);
      const deep = mix(float(1), paint.b.div(0.62).clamp(0.7, 1.08), front);
      const rims = smoothstep(1.549, 1.556, seen.rest.y).mul(0.7).oneMinus(); // nostrils and eyelids blush less than lips
      base.assign(mix(base, blood, paint.g.mul(front).mul(C.y).mul(rims)).mul(deep));
      // the forehead lives under a hat, the lower face in the sun
      const covered = smoothstep(1.622, 1.662, seen.rest.y);
      base.mulAssign(mix(vec3(0.97, 0.94, 0.92), vec3(1.05, 1.08, 1.09), covered));
      base.assign(mix(base, B.rgb, paint.r.mul(front).mul(0.8)));
      base.assign(
        mix(
          base,
          B.rgb,
          front
            .oneMinus()
            .mul(smoothstep(0.44, 0.52, seen.cloth.y))
            .mul(0.85),
        ),
      );
      base.mulAssign(seen.marks.w.max(0).pow(2).mul(0.93).oneMinus()); // the hollow of the mouth
      shine.subAssign(paint.g.mul(0.08).add(smoothstep(0.03, 0.0, abs(seen.rest.x)).mul(0.08)));
    }).Else(() => {
      const nail = smoothstep(0.42, 0.55, seen.marks.x),
        rim = smoothstep(0.28, 0.46, seen.marks.x).mul(nail.oneMinus());
      base.assign(mix(base, A.rgb.mul(vec3(1.1, 0.86, 0.8)), nail));
      base.mulAssign(rim.mul(0.45).oneMinus());
      base.assign(mix(base, blood, smoothstep(0.55, 0.3, seen.cloth.z).mul(0.5)));
      shine.subAssign(nail.mul(0.2));
    });
    colour.assign(base);
    roughness.assign(shine.add(pores.b.oneMinus().mul(0.22)));
    bleed.assign(base.mul(vec3(0.62, 0.24, 0.15)));
  }

  const surface = Fn(() => {
    const finish = finishOf(body, looks);
    roughness.assign(finish.rough);
    bleed.assign(vec3(0));
    nap.assign(vec3(0));
    const { colour, A, B, C } = dyed(body, looks, cloth);
    const uv = seen.cloth.xy;
    If(isCloth(), () => {
      const yarn = sheet(uv.div(YARN), LAYER.threads).toVar(),
        edge = fromEdge();
      const soft = step(finish.metal, 0.1).mul(step(0.55, finish.rough));
      colour.mulAssign(mix(float(1), yarn.b.mul(0.42).add(0.74).mul(yarn.r.mul(0.3).add(0.88)), soft));
      const worn = sheet(uv.div(CREASED).add(seen.who.w), LAYER.crumple).b;
      colour.mulAssign(mix(float(1), worn.mul(0.16).add(0.92), soft));
      const thread = stitches(edge).mul(soft);
      colour.assign(mix(colour, mix(C.rgb, colour.mul(1.7), 0.5), thread.mul(0.8)));
      colour.mulAssign(mix(smoothstep(0.0, 0.0022, edge).mul(0.35).add(0.65), float(1), step(seen.marks.x, 0.01)));
      nap.assign(colour.mul(soft).mul(0.75));
    });
    If(isHair(), () => {
      const strand = fract(uv.x.mul(3.7)),
        shell = step(0.02, seen.cloth.w);
      const combed = sheet(uv.mul(vec2(9, 2.5)), LAYER.hair)
        .b.pow(1.6)
        .mul(0.95)
        .add(0.22);
      colour.mulAssign(mix(strand.mul(0.9).add(0.55), combed, shell));
      roughness.assign(0.48);
      nap.assign(colour.mul(0.9));
    });
    If(isSkin(), () => skin(colour, A, B, C));
    If(slotIs('eye'), () => eye(colour, A.rgb));
    If(slotIs('teeth'), () => {
      colour.assign(vec3(0.6, 0.52, 0.4).mul(smoothstep(0.024, 0.006, abs(uv.x)).mul(0.6).add(0.12)));
      roughness.assign(0.25);
    });
    If(seen.cloth.w.greaterThan(0.02), () => {
      const strand = sheet(uv.mul(vec2(15, 5)), LAYER.hair).b;
      Discard(seen.cloth.w.greaterThan(strand.mul(1.05).add(0.1)));
    });
    return colour.mul(select(isSkin(), creased(seen.cloth.z), folded(seen.cloth.z)));
  });

  const relief = Fn(() => {
    const normal = viewNormal(body).toVar(),
      rise = vec2(0).toVar(),
      near = smoothstep(7, 2.5, positionView.z.negate());
    const slope = (uv, layer) => {
      const here = sheet(uv, layer).b;
      return vec2(sheet(uv.add(dFdx(uv)), layer).b.sub(here), sheet(uv.add(dFdy(uv)), layer).b.sub(here));
    };
    If(isSkin(), () => {
      const uv = skinUv().toVar();
      rise.assign(slope(uv, LAYER.pores).mul(0.00013));
      If(slotIs('face'), () => {
        const { at } = paintOf(body, faces, float(0)),
          layer = floor(body.look(looks, 2).x.add(0.5)).toInt().toVar();
        const crease = (uv_) => texture(faces, uv_).depth(layer).b,
          here = crease(at).toVar();
        rise.addAssign(vec2(crease(at.add(dFdx(at))).sub(here), crease(at.add(dFdy(at))).sub(here)).mul(0.001));
      });
    });
    If(isCloth(), () => {
      const uv = seen.cloth.xy.toVar(),
        tile = body.look(looks, 1).w,
        finish = finishOf(body, looks);
      const own = uv.div(tile).toVar(),
        layer = body.look(looks, 0).w.add(0.5).toInt().toVar();
      rise.assign(slope(own, layer).mul(body.look(looks, 2).w.fract().mul(0.02)));
      const soft = step(finish.metal, 0.1).mul(step(0.55, finish.rough));
      rise.addAssign(slope(uv.div(CREASED).add(seen.who.w).toVar(), LAYER.crumple).mul(0.0042).mul(soft));
      rise.addAssign(slope(uv.div(YARN).toVar(), LAYER.threads).mul(0.00042).mul(soft));
      // the hem is folded over and sewn down
      const hem = (edge) => smoothstep(0.0095, 0.008, edge).mul(0.0009).sub(stitches(edge).mul(0.0007));
      const edge = fromEdge().toVar(),
        here = hem(edge);
      const beside = vec2(hem(edge.add(dFdx(edge))), hem(edge.add(dFdy(edge)))).sub(here);
      rise.addAssign(beside.mul(step(0.01, seen.marks.x)).mul(soft));
    });
    return tilt(normal, rise.mul(near));
  });

  const material = new PersonMaterial({ side: THREE.DoubleSide });
  material.positionNode = body.shape(source, tables, { portrait: true });
  material.normalNode = relief();
  const colour = surface().toVar();
  material.colorNode = colour;
  // a small light in every eye, from whatever is bright overhead
  const mirrored = positionViewDirection.negate().reflect(normalView),
    up = normalWorld.y.mul(0.35).add(mirrored.y);
  const glint = street.sky
    .mul(smoothstep(0.7, 0.86, up))
    .mul(0.22)
    .mul(select(slotIs('eye'), 1, 0));
  // the lamps do not reach into an open mouth
  const inMouth = select(slotIs('teeth'), 0.12, smoothstep(0.35, 0.9, seen.marks.w).mul(0.9).oneMinus());
  const glow = street.glow(colour, seen.cloth.z.mul(select(slotIs('teeth').or(slotIs('face')), inMouth, 1)));
  material.emissiveNode = glow.add(glint);
  // brows and lashes hide most of the sky from the eyes
  material.aoNode = select(slotIs('eye'), 0.35, seen.cloth.z.mul(0.65).add(0.35));
  material.roughnessNode = roughness;
  material.metalnessNode = finishOf(body, looks).metal;
  material.bleed = bleed;
  material.nap = nap;
  return material;
}

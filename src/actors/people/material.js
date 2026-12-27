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
  clamp,
  abs,
  sign,
  floor,
  select,
  step,
  length,
  normalize,
  cross,
  dot,
  max,
  dFdx,
  dFdy,
  positionView,
  positionWorld,
  normalWorld,
  faceDirection,
  transformNormalToView,
  uniform,
} from 'three/tsl';

/** Layers of cloth.webp that are not patterns of a garment. */
export const LAYER = { felt: 9, hair: 13, crumple: 16, pores: 17, threads: 18 };

/** Colours that depend on the hour: lamp light bounced from walls and awnings, and what is seen of the sky. */
export function createStreet(streetLight) {
  const lampLevel = uniform(0),
    sky = uniform(new THREE.Color(0, 0, 0)),
    earth = uniform(new THREE.Color(0, 0, 0));
  return {
    /** Light on a surface of this colour that no lamp or sun in the scene accounts for. */
    glow(colour, shade) {
      // sun thrown back by earth and walls; without it faces in the shade turn blue
      const bounced = earth.mul(normalWorld.y.mul(-0.3).add(0.7));
      if (!streetLight) return colour.mul(bounced).mul(shade);
      const open = streetLight.at(positionWorld).r;
      const above = sky
        .mul(open)
        .mul(smoothstep(0.55, 0.95, open).mul(0.86).oneMinus())
        .mul(normalWorld.y.mul(0.5).add(0.5));
      return colour.mul(streetLight.bounceOn(normalWorld).mul(lampLevel).add(above).add(bounced)).mul(shade);
    },
    sky,
    set(now) {
      lampLevel.value = now.lamps;
      sky.value.copy(now.sky);
      earth.value.copy(now.earth);
    },
  };
}

/** Tilts a view-space normal by the slope of a height map. rise: change of height in metres over one pixel right and one down. */
export function tilt(normal, rise) {
  const px = dFdx(positionView),
    py = dFdy(positionView);
  const r1 = cross(py, normal),
    r2 = cross(normal, px),
    det = dot(px, r1).mul(faceDirection).toVar();
  const slope = r1.mul(rise.x).add(r2.mul(rise.y)).mul(sign(det));
  return normalize(abs(det).mul(normal).sub(slope));
}

export const viewNormal = (body) => normalize(transformNormalToView(body.seen.normal)).mul(faceDirection);

/** Third look texel: finish = 20 for metal + roughness in tenths, relief depth (cm) in the fraction. */
export function finishOf(body, looks) {
  const finish = floor(body.look(looks, 2).w).toVar(),
    metal = step(20, finish);
  return { metal: metal.mul(0.9), rough: finish.sub(metal.mul(20)).div(10) };
}

/** Cloth and everything else that wears a pattern: dye, wear, and street dust climbing from the hem. */
export function dyed(body, looks, cloth) {
  const { cloth: at, who } = body.seen;
  const A = body.look(looks, 0).toVar(),
    B = body.look(looks, 1).toVar(),
    C = body.look(looks, 2).toVar();
  const patch = texture(cloth, at.xy.mul(0.9).add(who.w.mul(7)))
      .depth(LAYER.felt)
      .toVar(),
    cloudy = patch.b;
  // cloth pulls and sags, so flat patterns bend; patterns with depth must stay in line with their relief
  const bent = vec2(patch.r.mul(0.025), cloudy.mul(0.012)).mul(step(C.w.fract(), 0.15));
  const weave = texture(cloth, at.xy.add(bent).div(B.w)).depth(A.w.add(0.5).toInt()).toVar();
  const worn = smoothstep(0.25, 0.6, cloudy).mul(0.3).add(0.7);
  const colour = mix(mix(A.rgb, B.rgb, weave.r.mul(worn)), C.rgb, weave.g.mul(worn)).toVar();
  colour.mulAssign(cloudy.sub(0.5).mul(0.42).add(1));
  // kept low and thin: more of it takes the colour of the ground and the robe seems to fade away
  const dusty = smoothstep(0.26, 0.02, who.z).mul(cloudy.mul(0.7).add(0.25)).mul(0.26);
  colour.assign(mix(colour, vec3(0.36, 0.27, 0.18), dusty));
  return { colour, weave, A, B, C };
}

/** The painted face: hair, blood under the skin, creases. `front` is 1 where the paint reaches. */
export function paintOf(body, faces, layer) {
  const x = body.seen.cloth.x.sub(0.5).mul(2).add(0.5);
  const at = clamp(vec2(x, body.seen.cloth.y.oneMinus()), 0.004, 0.996);
  return { paint: texture(faces, at).depth(layer.add(0.5).toInt()), front: smoothstep(0, 0.03, x).mul(smoothstep(1, 0.97, x)), at };
}

/** The material of everybody further than a few steps, and the one that casts shadows. */
export function createMaterials({ body, library, tables, looks, cloth, faces, street }) {
  const { seen, slotIs } = body;

  const surface = Fn(() => {
    const { colour, weave, A, B, C } = dyed(body, looks, cloth);
    If(slotIs('face'), () => {
      const { paint, front } = paintOf(body, faces, C.x);
      const blood = A.rgb.mul(vec3(0.96, 0.54, 0.49));
      const pores = texture(cloth, seen.cloth.xy.mul(vec2(2.2, 1))).depth(LAYER.felt).r;
      const skin = mix(A.rgb, blood, paint.g.mul(front).mul(C.y)).mul(pores.mul(0.16).add(0.93)).toVar();
      skin.mulAssign(mix(float(1), paint.b.div(0.62).clamp(0.74, 1.08), front));
      skin.assign(mix(skin, B.rgb, paint.r.mul(front).mul(0.92)));
      // the back of the head is close-cropped hair
      skin.assign(
        mix(
          skin,
          B.rgb,
          front
            .oneMinus()
            .mul(smoothstep(0.44, 0.52, seen.cloth.y))
            .mul(0.85),
        ),
      );
      colour.assign(skin);
    });
    If(slotIs('skin'), () => {
      colour.assign(A.rgb.mul(weave.b.mul(0.14).add(0.93)));
    });
    If(slotIs('eye'), () => {
      const r = length(seen.cloth.xy).toVar();
      const iris = mix(A.rgb, A.rgb.mul(2.6), smoothstep(0.18, 0.42, r));
      const eye = mix(iris, vec3(0.62, 0.57, 0.52), smoothstep(0.45, 0.52, r)).toVar();
      eye.assign(mix(vec3(0.004), eye, smoothstep(0.17, 0.21, r)));
      eye.mulAssign(smoothstep(0.55, 0.05, seen.cloth.y).mul(0.55).add(0.45)); // shadow of the upper lid
      colour.assign(eye);
    });
    If(seen.cloth.w.greaterThan(0.02), () => {
      const strand = texture(cloth, seen.cloth.xy.mul(vec2(15, 5))).depth(LAYER.hair).b;
      Discard(seen.cloth.w.greaterThan(strand.mul(1.05).add(0.1)));
    });
    return colour.mul(select(slotIs('face').or(slotIs('skin')), creased(seen.cloth.z), folded(seen.cloth.z)));
  });

  const relief = Fn(() => {
    const uv = seen.cloth.xy.div(body.look(looks, 1).w).toVar(),
      layer = body.look(looks, 0).w.add(0.5).toInt().toVar();
    const height = (at) => texture(cloth, at).depth(layer).b,
      here = height(uv).toVar();
    const deep = body
      .look(looks, 2)
      .w.fract()
      .mul(0.02)
      .mul(smoothstep(16, 5, positionView.z.negate()));
    const bare = select(slotIs('face').or(slotIs('eye')), 0, 1);
    const rise = vec2(height(uv.add(dFdx(uv))).sub(here), height(uv.add(dFdy(uv))).sub(here))
      .mul(deep)
      .mul(bare);
    return tilt(viewNormal(body), rise);
  });

  const material = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  material.positionNode = body.shape(library.source, tables);
  material.normalNode = relief();
  const colour = surface().toVar(),
    finish = finishOf(body, looks);
  material.colorNode = colour;
  material.emissiveNode = street.glow(colour, seen.cloth.z);
  material.aoNode = seen.cloth.z.mul(0.8).add(0.2);
  material.roughnessNode = select(slotIs('eye'), 0.16, select(slotIs('face').or(slotIs('skin')), 0.56, finish.rough));
  material.metalnessNode = finish.metal;

  // thinner than the person, so nobody shades their own cheek
  const caster = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  caster.positionNode = body.shape(library.source, tables, { inset: 0.012, full: false });
  return { material, caster };
}

/** Light seeps through skin, so its creases turn red rather than black. */
export const creased = (shade) => mix(vec3(1), vec3(0.7, 0.47, 0.4), shade.oneMinus().max(0).mul(0.7));

/** Deep folds are darker and a little warmer, as light bounces between the cloth. */
export const folded = (shade) => mix(vec3(1), vec3(0.34, 0.26, 0.24), max(shade.oneMinus(), 0).mul(0.85));

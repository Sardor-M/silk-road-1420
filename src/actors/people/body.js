import {
  Fn,
  attribute,
  vertexIndex,
  int,
  ivec2,
  float,
  vec3,
  vec4,
  textureLoad,
  uniform,
  varyingProperty,
  positionPrevious,
  cross,
  dot,
  normalize,
  mix,
  smoothstep,
  clamp,
  abs,
  sign,
  max,
  floor,
  select,
  sin,
  cos,
  step,
  length,
  exp,
} from 'three/tsl';

export const PARTS = 6,
  LOOK_TEXELS = 3;
/** Texels per person in the pose texture: two per bone, then place, size, gaze and mouth. */
export const poseWidth = (bones) => bones * 2 + 4;

const EYE = { x: 0.0315, y: 1.603, z: 0.0835 },
  JAW = { y: 1.588, z: 0.012 };
const LID_TURN = Math.PI / 3,
  LID_AT_REST = 0.17,
  JAW_TURN = 0.24;

/**
 * The vertex stage shared by all materials. It picks a person's parts out of the library and bends
 * them with dual quaternions, which keep elbows and shoulders full.
 */
export function createBody({ library, pose, people }) {
  const { slots, rest } = library,
    bones = library.bones.length;
  const HEAD = library.bones.indexOf('head'),
    FIRST_SKIRT = library.bones.indexOf('skirt0');
  const clock = uniform(0),
    clockBefore = uniform(0);
  const seen = {
    normal: varyingProperty('vec3', 'vPersonNormal'),
    cloth: varyingProperty('vec4', 'vPersonCloth'), // uv, shade, fray
    who: varyingProperty('vec4', 'vPersonWho'), // material, person, resting height, seed
    marks: varyingProperty('vec4', 'vPersonMarks'), // portrait only
    rest: varyingProperty('vec3', 'vPersonRest'), // portrait only: the point on the resting body
  };
  const extra = (k, row) => textureLoad(pose, ivec2(int(bones * 2 + k), row));
  const rotate = (q, v) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));
  const turnX = (p, y, z, angle) => {
    const s = sin(angle),
      c = cos(angle),
      dy = p.y.sub(y),
      dz = p.z.sub(z);
    return vec3(p.x, dy.mul(c).sub(dz.mul(s)).add(y), dy.mul(s).add(dz.mul(c)).add(z));
  };

  /** Lids, jaw, lips and brows, on the resting head. Marks: lid, jaw, corner of the mouth, inside of the mouth. */
  const express = (at, marks, slot, row) => {
    const gaze = extra(2, row),
      mouth = extra(3, row),
      p = vec3(at).toVar(),
      side = sign(p.x);
    const onFace = step(abs(slot.sub(slots.indexOf('face')).mul(slot.sub(slots.indexOf('hair')))), 0.5);
    // upper lids follow the eyes
    const droop = sin(extra(1, row).w.mul(71)).mul(0.05).add(LID_AT_REST);
    const shut = clamp(gaze.z.sub(gaze.y.mul(0.6)).add(droop).sub(mouth.y.mul(0.12)), -0.12, 1);
    p.assign(turnX(p, float(EYE.y), float(EYE.z), marks.x.mul(shut).mul(LID_TURN).mul(onFace)));
    // a turning lid would cut into the eyeball, which is not a perfect fit
    const bulge = abs(marks.x).mul(shut.max(0)).mul(onFace).mul(0.0022);
    p.addAssign(
      p
        .sub(vec3(side.mul(EYE.x), EYE.y, EYE.z))
        .normalize()
        .mul(bulge),
    );
    const brow = smoothstep(1.608, 1.622, at.y)
      .mul(smoothstep(1.675, 1.64, at.y))
      .mul(smoothstep(0.05, 0.085, at.z))
      .mul(onFace);
    p.y.addAssign(mouth.y.mul(brow).mul(0.0038));
    const corner = marks.z.mul(onFace);
    const wider = mouth.x.mul(0.004).sub(mouth.z.mul(0.0052)),
      forward = mouth.z.mul(0.003).sub(mouth.x.mul(0.0015));
    p.addAssign(vec3(side.mul(wider), mouth.x.mul(0.0036), forward).mul(corner));
    const chin = marks.y.mul(onFace);
    return turnX(p, float(JAW.y), float(JAW.z), chin.mul(gaze.w).mul(JAW_TURN));
  };

  /** Bends one point (and normal) for a person; row picks this frame or the one before. */
  const bend = (p, n, boneIds, weights, row, time) => {
    const bone = (i) => ({
      real: textureLoad(pose, ivec2(boneIds[i].mul(2), row)),
      dual: textureLoad(pose, ivec2(boneIds[i].mul(2).add(1), row)),
    });
    const first = bone(0);
    const real = first.real.mul(weights[0]).toVar(),
      dual = first.dual.mul(weights[0]).toVar();
    for (let i = 1; i < 4; i++) {
      const b = bone(i);
      const w = weights[i].mul(select(dot(first.real, b.real).lessThan(0), -1, 1));
      real.addAssign(b.real.mul(w));
      dual.addAssign(b.dual.mul(w));
    }
    const k = length(real).reciprocal().toVar();
    real.mulAssign(k);
    dual.mulAssign(k);
    const shift = dual.xyz.mul(real.w).sub(real.xyz.mul(dual.w)).add(cross(real.xyz, dual.xyz)).mul(2);
    const at = rotate(real, p).add(shift).toVar();
    const place = extra(0, row),
      size = extra(1, row);
    // loose hems move a little in the air
    const loose = weights[0].mul(step(float(FIRST_SKIRT), boneIds[0].toFloat())).mul(smoothstep(1.0, 0.3, p.y));
    const sway = time.mul(1.9).add(p.x.mul(7)).add(p.z.mul(9)).add(size.w.mul(40));
    at.addAssign(
      vec3(sin(sway), 0, sin(sway.mul(0.83).add(1)))
        .mul(0.007)
        .mul(loose),
    );
    at.mulAssign(vec3(size.x, size.y, size.x));
    const s = sin(place.w),
      c = cos(place.w);
    const face = (v) => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
    return { position: face(at).add(place.xyz), normal: face(rotate(real, n).div(vec3(size.x, size.y, size.x))) };
  };

  /** Small differences that keep two people with the same face apart: width, length of the lower face, nose. */
  const own = (p, seed) => {
    const unlike = (k) => sin(seed.mul(k)),
      low = smoothstep(1.6, 1.54, p.y).mul(smoothstep(1.44, 1.5, p.y));
    const nose = exp(p.x.mul(p.x).mul(-5200))
      .mul(smoothstep(0.105, 0.12, p.z))
      .mul(smoothstep(1.545, 1.56, p.y));
    return vec3(
      p.x.mul(unlike(91).mul(0.045).mul(low).add(1)),
      p.y.add(unlike(57).mul(0.0035).mul(low)),
      p.z.add(unlike(133).mul(0.003).mul(nose)),
    );
  };

  /** source: textures of the level, tables: which parts each person wears there. */
  const shape = (source, tables, { inset = 0, full = true, portrait = false } = {}) =>
    Fn((builder) => {
      const tag = attribute('who', 'vec2'); // person, level of detail within the source
      const who = int(tag.x.add(0.5)).toVar(),
        level = int(tag.y.add(0.5));
      const corner = int(-1).toVar(),
        left = int(vertexIndex).toVar();
      for (let i = 0; i < PARTS; i++) {
        const cell = textureLoad(tables, ivec2(level.mul(PARTS).add(i), who));
        const start = int(cell.x),
          count = int(cell.y);
        corner.assign(select(corner.lessThan(0).and(left.greaterThanEqual(0)).and(left.lessThan(count)), start.add(left), corner));
        left.subAssign(count);
      }
      const missing = corner.lessThan(0);
      const c = max(corner, 0).toVar(),
        { perRow, texels } = source;
      const row = c.div(perRow).toVar();
      const point = int(textureLoad(source.order, ivec2(c.sub(row.mul(perRow)), row)).x.add(0.5)).toVar();
      const y = point.div(perRow).toVar(),
        x = point.sub(y.mul(perRow)).mul(texels).toVar();
      const texel = (k) => textureLoad(source.points, ivec2(x.add(k), y)).toVar();
      const a = texel(0),
        b = texel(1),
        d = texel(2),
        marks = portrait ? texel(3) : null;

      const up = float(1).sub(abs(b.x)).sub(abs(b.y)).toVar(),
        fold = max(up.negate(), 0);
      const unfold = (v) => v.sub(fold.mul(select(v.greaterThanEqual(0), 1, -1)));
      const n = normalize(vec3(unfold(b.x), up, unfold(b.y))).toVar();
      const ids = int(d.x.add(0.5)).toVar();
      const boneIds = [0, 6, 12, 18].map((k) => ids.shiftRight(k).bitAnd(63).toVar());
      const weights = [d.y, d.z, d.w, max(float(1).sub(d.y).sub(d.z).sub(d.w), 0)].map((w) => w.toVar());
      const packed = a.w.toVar(),
        slot = floor(packed.div(65536)),
        low = packed.sub(slot.mul(65536)),
        shade = floor(low.div(256));

      // children are small adults with a larger head
      const size = extra(1, who);
      const onHead = weights.reduce((sum, w, i) => sum.add(w.mul(select(boneIds[i].equal(HEAD), 1, 0))), float(0)).toVar();
      const pivot = vec3(...rest[HEAD]);
      const grown = (at) => mix(at, own(at, size.w).sub(pivot).mul(size.z).add(pivot), onHead).sub(n.mul(inset));
      const posed = (person) => grown(portrait ? express(a.xyz, marks, slot, person) : a.xyz);

      const now = bend(posed(who).toVar(), n, boneIds, weights, who, clock);
      const hide = (v) => select(missing, vec3(0, -50, 0), v);
      if (full) {
        seen.normal.assign(now.normal);
        seen.cloth.assign(vec4(b.zw, shade.div(255), low.sub(shade.mul(256)).div(255)));
        seen.who.assign(vec4(slot, who.toFloat(), a.y, size.w));
        if (portrait) {
          seen.marks.assign(marks);
          seen.rest.assign(a.xyz);
        }
        if (builder.needsPreviousData?.()) {
          const then = who.add(people);
          positionPrevious.assign(hide(bend(posed(then).toVar(), n, boneIds, weights, then, clockBefore).position));
        }
      }
      return hide(now.position);
    })();

  const person = () => int(seen.who.y.add(0.5));
  return {
    seen,
    shape,
    extra: (k) => extra(k, person()),
    slotIs: (name) => abs(seen.who.x.sub(slots.indexOf(name))).lessThan(0.5),
    /** Colours, pattern and finish of this person's material, or of another one they wear, see looks.js. */
    look: (looks, k, slot) => {
      const material = slot ? int(slots.indexOf(slot)) : int(seen.who.x.add(0.5));
      return textureLoad(looks, ivec2(material.mul(LOOK_TEXELS).add(k), person()));
    },
    tick(t, dt) {
      clockBefore.value = t - dt;
      clock.value = t;
    },
  };
}

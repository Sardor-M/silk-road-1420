import {
  Fn,
  If,
  Loop,
  attribute,
  cameraPosition,
  cameraViewMatrix,
  dot,
  exp,
  float,
  int,
  max,
  min,
  mix,
  positionWorld,
  pow,
  screenUV,
  sin,
  smoothstep,
  texture,
  time,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { FLOW } from '../plan.js';

const RING_LIFE = 3.2,
  RING_REACH = 2.8;
const SHALLOW = vec3(0.2, 0.15, 0.092),
  DEEP = vec3(0.118, 0.098, 0.066),
  FOAM = vec3(0.62, 0.55, 0.45);
/** Seen from above: sand close under the surface, and the greenish dark of the deep channel. */
const SHOAL = vec3(0.42, 0.3, 0.172),
  CHANNEL = vec3(0.062, 0.066, 0.05);
/** Light that a widely ruffled mirror hands on: the glare of the sun is spread out by `glitter` instead. */
const SPREAD = vec3(1.15, 0.82, 0.6);
/** Brightest light that the mirror may hand on, so that single pixels do not flash. */
const BRIGHTEST = vec3(2.4);

/** Colour and cover of the water at one point. `close`: also what only shows from a few metres. */
export function createSurface({ mirror, ripples, air, now, sunStrength, rings, sky: u, close }) {
  /** Rings spreading from feet, poles and the ferry. */
  const addRings = (wave, p) =>
    Loop({ start: int(0), end: int(rings.array.length) }, ({ i }) => {
      const r = rings.element(i),
        age = now.sub(r.z),
        d = p.sub(r.xy),
        l = d.length().max(0.02);
      If(age.lessThan(RING_LIFE).and(l.lessThan(RING_REACH)), () => {
        const off = l.sub(age.mul(0.62)),
          wide = age.mul(0.12).add(0.1);
        const band = exp(off.div(wide).pow(2).negate())
          .mul(r.w)
          .mul(exp(age.mul(-1.15)));
        wave.addAssign(
          d.div(l).mul(
            sin(off.mul(float(9).div(wide.mul(6).add(0.35))))
              .mul(band)
              .mul(0.75),
          ),
        );
      });
    });

  /** The mirrored picture, pushed about by the slopes: far more up and down than sideways, as on real water. */
  function mirrored(wave, { deep, away, rough, wide }) {
    const tilt = cameraViewMatrix.mul(vec4(wave.x, 0, wave.y, 0)).xyz,
      calm = smoothstep(0, 0.35, deep).mul(0.6).add(0.4);
    const push = vec2(tilt.x.mul(0.34), tilt.z.mul(0.85))
      .mul(calm)
      .mul(smoothstep(1.5, 9, away).mul(0.7).add(0.3))
      .toVar();
    const base = mirror.uvNode ?? screenUV.flipX();
    const read = (x, y) => mirror.sample(vec2(base.x.add(x), base.y.add(y)).clamp(0.002, 0.998)).rgb.min(mix(BRIGHTEST, SPREAD, wide));
    // ripples too small to draw smear what is mirrored into upright streaks, more so far away and in ruffled lanes
    const smear = rough
      .mul(0.03)
      .add(0.012)
      .mul(smoothstep(3, 40, away))
      .toVar();
    const streak = (k, y) => read(push.x.mul(k), push.y.mul(k).add(smear.mul(y)));
    const middle = streak(1, 0).toVar();
    const seen = middle.mul(0.42).add(streak(0.6, 0.6).mul(0.29)).add(streak(1.5, -0.6).mul(0.29)).toVar();
    // dark shapes against a bright sky keep their outline where the ripples would wash it out, drawn out toward the eye
    const pull = min(smear.mul(1.3), cameraPosition.y.abs().div(away).mul(0.17)),
      below = read(push.x, push.y.sub(pull));
    seen.assign(mix(seen, min(middle, below), smoothstep(75, 45, away).mul(0.5)));
    return seen;
  }

  return Fn(() => {
    const p = positionWorld.xz,
      deep = attribute('deep', 'vec2').x.max(0).toVar(),
      free = attribute('deep', 'vec2').y;
    const eye = cameraPosition.sub(positionWorld).toVar(),
      away = eye.length().toVar(),
      view = eye.div(away).toVar();
    // along and across the current
    const s = vec2(dot(p, vec2(FLOW.x, FLOW.z)), dot(p, vec2(FLOW.z, -FLOW.x))).toVar();
    /** The ripple picture, stretched to a length and width in metres and carried along at a speed in metres a second. */
    const drift = (long, wide, speed, shift) => texture(ripples, s.div(vec2(long, wide)).sub(vec2(time.mul(speed).div(long), shift)));
    const layer = (...how) => drift(...how).rg.sub(0.5);

    // lanes: glassy slicks and ruffled water, drawn out along the current
    const rough = smoothstep(
      0.4,
      0.62,
      drift(150, 26, 0.55, 0.3)
        .b.mul(0.6)
        .add(drift(61, 9.5, 0.7, 0.7).b.mul(0.4)),
    ).toVar();
    const slope = layer(4.6, 3.3, 0.55, 0.1)
      .add(layer(1.7, 1.25, 0.72, 0.6).mul(0.75))
      .add(layer(13, 8.5, 0.62, 0.35).mul(0.9))
      .toVar();
    slope.mulAssign(
      rough
        .mul(0.115)
        .add(0.03)
        .mul(mix(0.45, 1, free)),
    );
    const fine = layer(0.62, 0.5, 0.35, 0.15)
      .add(layer(0.27, 0.24, 0.28, 0.5))
      .toVar();
    if (close) slope.addAssign(fine.mul(smoothstep(9, 1.5, away)).mul(rough.mul(0.1).add(0.045)));
    const wave = vec2(slope.x.mul(FLOW.x).add(slope.y.mul(FLOW.z)), slope.x.mul(FLOW.z).sub(slope.y.mul(FLOW.x))).toVar();
    If(away.lessThan(46), () => {
      addRings(wave, p);
    });

    const n = vec3(wave.x.negate(), 1, wave.y.negate()).normalize().toVar(),
      facing = max(dot(view, n), 0.02).mul(0.82);
    // at a flat angle one pixel holds many ripples, and the steep backs turn some of the sky away
    const fresnel = pow(facing.oneMinus(), 5)
      .mul(0.98)
      .add(0.02)
      .mul(mix(1, 0.86, smoothstep(20, 160, away)))
      .toVar();
    // from high up or far away a pixel holds a whole field of ripples
    const above = smoothstep(4, 34, cameraPosition.y).toVar(),
      wide = max(above, smoothstep(70, 260, away)).toVar();
    const seen = mirrored(wave, { deep, away, rough, wide });
    // gusts that ruffle the river in patches, and threads of silt that the current draws out
    const gust = float(0.5).toVar(),
      silt = float(0).toVar();
    If(above.greaterThan(0.01), () => {
      gust.assign(
        smoothstep(
          0.34,
          0.68,
          drift(420, 260, 1.6, 0.15)
            .b.mul(0.6)
            .add(drift(140, 95, 2.1, 0.6).b.mul(0.4)),
        ),
      );
      // the threads bend round the shoals
      const bent = s.y.add(deep.mul(4)).add(gust.mul(14)),
        gone = s.x.sub(time.mul(0.6));
      const thread = (long, broad, at) => texture(ripples, vec2(gone.div(long).add(at), bent.div(broad))).b;
      silt.assign(
        thread(310, 64, 0.2)
          .mul(0.65)
          .add(thread(150, 23, 0.8).mul(0.35))
          .sub(0.5)
          .mul(above),
      );
      fresnel.mulAssign(mix(1, gust.mul(0.45).add(0.68), above));
    });

    // sparkle: the sun in ripples too small for the mirror
    const chop = wave.mul(1.7).add(fine.mul(rough.mul(0.3).add(0.1)).mul(smoothstep(190, 10, away).mul(0.8).add(0.2)));
    const facet = vec3(chop.x.negate(), 1, chop.y.negate()).normalize();
    const bounce = view.negate().sub(facet.mul(dot(view.negate(), facet).mul(2))),
      near = max(dot(bounce, u.sunDir), 0);
    const points = pow(near, 2200).mul(60).mul(above.oneMinus()).add(pow(near, 300).mul(0.34).mul(wide.oneMinus()));
    const spark = points
      .mul(u.sunColor)
      .mul(sunStrength)
      .mul(0.42)
      .min(vec3(5, 3.4, 1.7));

    // the sun in all the ripples of a pixel at once: a long path toward the eye, wider where the wind blows
    const half = view.add(u.sunDir).normalize(),
      lean = half.xz.div(half.y.max(0.02)).add(wave);
    const spread = mix(0.0042, 0.0115, max(rough.mul(0.6), gust.mul(above)));
    const grain = smoothstep(0.34, 0.72, drift(11, 3.1, 0.7, 0.4).b)
      .mul(1.3)
      .add(0.35);
    const glitter = exp(dot(lean, lean).div(spread.mul(-2)))
      .mul(grain)
      .mul(wide)
      .mul(u.sunColor)
      .mul(sunStrength)
      .mul(0.15);

    // silt in the light: the body of the water, with clouds that the current stirs up
    const cloud = close
      ? drift(5.2, 2.1, 0.4, 0.45)
          .b.sub(0.5)
          .mul(smoothstep(30, 6, away))
      : float(0);
    const daylight = mix(u.horizon, u.zenith, 0.5)
      .mul(u.skyIntensity)
      .mul(0.75)
      .add(u.sunColor.mul(sunStrength).mul(u.sunDir.y.max(0)).mul(0.42))
      .toVar();
    const flat = mix(SHALLOW, DEEP, smoothstep(0.25, 1.6, deep));
    const sounded = mix(SHOAL, mix(SHALLOW, CHANNEL, smoothstep(0.55, 1.7, deep)), smoothstep(0.12, 0.8, deep)).mul(silt.mul(1.1).add(1));
    // whatever stands dark in the mirror also keeps the light of the sky from the water under it
    const bright = (light) => dot(light, vec3(0.3, 0.6, 0.1));
    const usual = bright(u.horizon).mul(u.skyIntensity),
      open = max(above, smoothstep(0.12, 0.7, bright(seen).div(usual))).toVar();
    const body = mix(flat, sounded, above)
      .mul(open.mul(0.6).add(0.4))
      .mul(daylight)
      .mul(rough.mul(0.1).add(0.95))
      .mul(cloud.mul(0.55).add(1));
    const hides = exp(deep.mul(cloud.mul(3).sub(5.2))).oneMinus();

    // the edge creeps up the sand and back
    const lap = sin(time.mul(0.8).add(rough.mul(3)).add(s.x.mul(0.45)))
      .mul(0.5)
      .add(0.5)
      .mul(0.016)
      .mul(smoothstep(40, 12, away))
      .toVar();
    const film = smoothstep(lap, lap.add(0.022), deep);
    const color = mix(body.mul(hides), seen, fresnel)
      .add(spark.mul(fresnel.mul(0.8).add(0.12)))
      .add(glitter)
      .toVar();
    const cover = max(mix(hides, 1, fresnel), open.oneMinus().mul(0.78)).toVar();
    if (close) {
      // a broken line of scum where the water ends, and a few flakes of it farther out
      const flakes = drift(0.9, 0.7, 0.05, 0.2)
        .b.mul(0.6)
        .add(drift(0.21, 0.19, 0.05, 0.6).b.mul(0.4))
        .toVar();
      const line = smoothstep(0.045, 0.012, deep.sub(lap)).mul(0.2),
        rafts = smoothstep(0.52, 0.66, drift(7, 2.6, 0.4, 0.8).b).mul(0.09);
      const foam = smoothstep(0.76, 0.84, flakes.add(max(line, rafts)))
        .mul(smoothstep(22, 7, away))
        .mul(free.mul(0.4).add(0.12))
        .toVar();
      color.assign(mix(color, FOAM.mul(daylight).mul(1.5), foam));
      cover.assign(max(cover, foam));
    }
    const v = air.veil(positionWorld).toVar();
    return vec4(mix(color, v.rgb.mul(cover), v.a), cover).mul(film);
  })();
}

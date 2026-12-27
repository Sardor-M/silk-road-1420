import * as THREE from 'three/webgpu';
import {
  Fn,
  struct,
  texture,
  vec2,
  vec3,
  float,
  positionWorld,
  cameraPosition,
  normalLocal,
  transformNormalToView,
  mix,
  smoothstep,
  clamp,
  max,
  abs,
  rotate,
  sin,
  time,
  specularF90,
} from 'three/tsl';
import { LAYOUT } from '../layout.js';
import { cover, feather, fieldColor, FEATHER } from './field.js';
import { skyTone } from './air.js';

const DEPTH = { earth: 48, sand: 40, prints: 50, salt: 40 }; // full range of each surface file, mm
const unpack = (t, depth) => {
  const s = t.rg.mul(2).sub(1);
  return vec3(s.div(max(s.mul(s).oneMinus(), 0.02).sqrt()), t.b.sub(0.5).mul(depth));
};
const Layers = struct({ surface: 'vec3', color: 'vec3', roughness: 'float' }, 'SteppeGround');

export async function loadGround(assets) {
  const load = async (url, kind) => {
    const t = await assets.texture(`textures/${url}.webp`, { kind, large: true });
    t.flipY = false;
    t.anisotropy = 4; // this ground reads some forty pictures, and more than this only costs time
    return t;
  };
  const [earthColor, earth, sand, prints, salt, drift] = await Promise.all([
    load('landscape/earth-color', 'color'),
    load('landscape/earth-surface', 'data'),
    load('landscape/sand-surface', 'data'),
    load('landscape/prints-surface', 'data'),
    load('steppe/salt', 'data'),
    load('steppe/drift', 'data'),
  ]);
  return { earthColor, earth, sand, prints, salt, drift };
}

/** Dry earth, the braided paths of the caravans, salt crust, and sand on the move. */
export function createGroundMaterial(tex, land, air, sky) {
  const material = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
  const setupSpecular = material.setupSpecular; // dust has no smooth surface to gleam
  material.setupSpecular = function (builder) {
    setupSpecular.call(this, builder);
    specularF90.assign(0.12);
  };
  const p = positionWorld.xz,
    away = positionWorld.sub(cameraPosition).length();
  const lay = (t, size, angle, offset, depth) => {
    const at = rotate(p, float(angle))
        .div(size)
        .add(vec2(...offset)),
      s = unpack(texture(t, at), depth);
    return { at, surface: vec3(rotate(s.xy, float(-angle)), s.z) };
  };

  const fineDust = (at) => texture(tex.earth, at.div(1.3)).b;

  const layers = Fn(() => {
    const m = land.read().toVar(),
      c = cover(tex.drift, p, m, null, away).toVar(),
      forms = land.forms().toVar();
    const side = m.y,
      salty = max(m.z, forms.x).toVar(),
      uneven = c.z;
    // from the air the small pictures would show how they repeat, so far off a very large one takes over
    const high = smoothstep(35, 120, away).toVar(),
      broad = (size, angle) => texture(tex.drift, rotate(p, float(angle)).div(size));
    const slow = mix(mix(broad(31, 0.6), broad(149, 1.7), high), broad(870, 0.9), smoothstep(400, 1500, away)).toVar(),
      vast = mix(broad(640, 2.6).r, broad(2300, 0.4).g, 0.45).sub(0.5).toVar();

    // earth, two turns of the same picture so that no repeat shows
    const a = lay(tex.earth, 4, 0, [0, 0], DEPTH.earth),
      b = lay(tex.earth, 6.3, 2.2, [0.31, 0.77], DEPTH.earth),
      swap = smoothstep(0.42, 0.58, slow.r);
    const surface = mix(a.surface, b.surface, swap).toVar();
    const mean = texture(tex.earthColor, vec2(0.5)).level(12).rgb,
      grains = mix(texture(tex.earthColor, a.at).rgb, texture(tex.earthColor, b.at).rgb, swap);
    const color = mix(grains, mean, smoothstep(90, 380, away))
      .mul(vec3(0.82, 0.755, 0.64))
      .mul(slow.g.sub(0.5).mul(0.35).add(1))
      .toVar();

    // camels walk one behind the other, so a caravan road is a braid of narrow paths
    const path = float(0).toVar();
    [
      [0, 1.0, 0.42, 0],
      [2.1, 1.5, 0.3, 0.31],
      [-2.4, 1.7, 0.3, 0.62],
      [4.6, 2.6, 0.24, 0.17],
      [-5.4, 3.0, 0.22, 0.83],
    ].forEach(([at, wander, half, shift], i) => {
      const bend = texture(tex.drift, vec2(p.y.div(118).add(shift), shift))
          .r.sub(0.5)
          .mul(wander * 2.4),
        d = abs(side.sub(at).sub(bend));
      path.assign(max(path, smoothstep(half + 0.42, half * 0.5, d).mul(i < 3 ? 1 : 0.62)));
    });
    const worn = max(smoothstep(4.4, 1.2, abs(side).add(uneven.mul(1.6))).mul(0.55), max(path, m.w.mul(0.8))).toVar();
    const steps = lay(tex.prints, 7, 0.12, [0, 0], DEPTH.prints)
      .surface.mul(smoothstep(0.25, 0.8, worn))
      .toVar();
    const dust = vec3(0.57, 0.445, 0.29).mul(slow.b.sub(0.5).mul(0.25).add(1));
    color.assign(mix(color, dust, worn.mul(0.72)));
    surface.assign(mix(surface, surface.mul(0.4), worn).add(steps));
    surface.z.subAssign(path.mul(40));
    color.mulAssign(clamp(steps.z.mul(0.02).add(1), 0.7, 1.12));

    // dry stems and litter between the plants; far off, where no plant is drawn, the colour of the whole field
    const field = fieldColor(c.y, c.w).toVar(),
      litter = c.x.mul(smoothstep(0.35, 0.75, texture(tex.earth, p.div(1.7)).b)).mul(0.5);
    color.assign(mix(color, field.mul(0.8), litter));
    color.assign(mix(color, field, c.x.mul(smoothstep(14, 130, away)).mul(0.9)));

    const plumes = feather(tex.drift, p, m)
        .mul(smoothstep(8, 90, away))
        .mul(smoothstep(2600, 700, away))
        .toVar(),
      gust = air.gust(p);
    color.assign(mix(color, FEATHER.mul(gust.mul(0.5).add(0.72)), plumes.mul(0.85)));

    // the large shapes of the plain: bare rises and dark hollows, moist banks, pale beds, and the dots of the saxaul
    color.mulAssign(vast.mul(high).mul(1.1).add(1).clamp(0.72, 1.24));
    color.assign(mix(color, vec3(0.29, 0.27, 0.16), forms.z.mul(0.62)));
    const gravel = vec3(0.53, 0.46, 0.355).mul(fineDust(p).mul(0.4).add(0.8));
    color.assign(mix(color, gravel, forms.y.mul(0.85)));
    const sprays = broad(7, 1.2).b.mul(0.55).add(broad(16, 2.7).r.mul(0.45)),
      // beyond some hundred metres the single shrubs melt into one dark tone
      crowns = mix(smoothstep(0.52, 0.6, sprays), 0.4, smoothstep(260, 700, away)),
      thicket = forms.w.mul(smoothstep(24, 110, away)).toVar();
    color.assign(mix(color, vec3(0.27, 0.235, 0.15), thicket.mul(0.5)));
    color.assign(mix(color, vec3(0.135, 0.13, 0.07), thicket.mul(crowns).mul(0.85)));

    // salt: white plates with raised rims, dirtier and broken toward the shore
    const s1 = lay(tex.salt, 3.1, 0.2, [0, 0], DEPTH.salt),
      s2 = lay(tex.salt, 6.4, 1.3, [0.4, 0.1], DEPTH.salt),
      fine = lay(tex.earth, 2.1, 0.8, [0.2, 0.6], DEPTH.earth);
    const crust = smoothstep(0.3, 0.62, salty.add(uneven.mul(0.45)).add(s1.surface.z.mul(0.006)).sub(worn.mul(0.38))).toVar();
    const damp = smoothstep(0.05, 0.4, salty.add(uneven.mul(0.4))).mul(crust.oneMinus());
    color.mulAssign(mix(vec3(1), vec3(0.72, 0.68, 0.64), damp.mul(0.8)));
    // where spring water stood longest the clay has dried into plates; the rims of the salt picture, turned over, are its cracks
    const pan = texture(tex.salt, rotate(p, float(0.7)).div(1.15)).toVar(),
      cracked = damp
        .mul(smoothstep(0.42, 0.56, slow.r.add(fine.surface.z.mul(0.004))))
        .mul(worn.oneMinus())
        .toVar(),
      crack = smoothstep(0.52, 0.74, pan.b).toVar();
    const clay = vec3(0.47, 0.375, 0.275).mul(pan.b.sub(0.5).mul(0.3).add(1));
    color.assign(mix(color, mix(clay, vec3(0.1, 0.07, 0.045), crack), cracked));
    surface.assign(
      mix(
        surface,
        unpack(pan, DEPTH.salt)
          .mul(vec3(-1.3, -1.3, -1))
          .add(fine.surface.mul(0.2)),
        cracked,
      ),
    );
    // in places the plates are buried under loose white powder, or the mud shows through a thin skin of salt
    const pans = mix(broad(17, 2.5), broad(97, 0.35), high).toVar(),
      powder = smoothstep(0.48, 0.66, pans.r),
      thin = smoothstep(0.5, 0.72, pans.g.add(uneven.mul(0.25)));
    const plate = mix(mix(s1.surface, s2.surface, smoothstep(0.35, 0.65, slow.g)), fine.surface.mul(0.45), powder.mul(0.72)).toVar(),
      stains = smoothstep(0.3, 0.7, broad(211, 2.1).r.mul(0.6).add(slow.b.mul(0.4))),
      smooth = smoothstep(14, 60, away).toVar(), // from there on the plates would show as a weave
      bright = mix(smoothstep(-13, 5, plate.z), stains.mul(0.45).add(0.5), smooth);
    const white = mix(vec3(0.44, 0.365, 0.275), vec3(0.76, 0.715, 0.635), bright.mul(thin.mul(0.55).oneMinus())).mul(
      texture(tex.earth, p.div(0.9)).b.sub(0.5).mul(0.35).mul(smooth.oneMinus()).add(1),
    );
    color.assign(mix(color, white.mul(mix(float(1), 0.74, worn)), crust));
    surface.assign(
      mix(
        surface,
        plate
          .mul(vec3(1.15, 1.15, 1))
          .mul(mix(float(1), 0.35, worn))
          .add(steps.mul(0.5)),
        crust,
      ),
    );

    // heat over the salt: far strips of it mirror the sky, and shiver
    const wave = texture(tex.drift, vec2(p.x.div(260).add(time.mul(0.006)), p.y.div(34).add(time.mul(0.021)))).r.add(
      sin(time.mul(2.3).add(p.x.mul(0.09)).add(p.y.mul(0.5))).mul(0.05),
    );
    const mirage = smoothstep(62, 170, away)
      .mul(smoothstep(0.46, 0.6, wave))
      .mul(smoothstep(0.55, 0.95, salty))
      .mul(smoothstep(0.24, 0.08, cameraPosition.y.sub(positionWorld.y).div(away)))
      .mul(air.storm.oneMinus());
    color.assign(mix(color, skyTone(sky).mul(0.62), mirage.mul(0.85)));

    // sand running with the wind in long ropes
    const w = vec2(air.dir.y, air.dir.x.negate()),
      across = p.dot(w),
      down = p.dot(air.dir).sub(air.gone);
    const rope = texture(tex.drift, vec2(across.div(5.5).add(texture(tex.drift, p.div(37)).g.mul(0.5)), down.div(45)))
      .r.mul(0.6)
      .add(texture(tex.drift, vec2(across.div(2.1), down.div(21))).b.mul(0.4));
    const run = smoothstep(0.47, 0.7, rope.add(air.gust(p).sub(0.5).mul(0.22)))
      .mul(air.storm)
      .mul(0.88);
    const loose = lay(tex.sand, 2.4, 0.5, [0, 0], DEPTH.sand).surface,
      blown = vec3(0.6, 0.42, 0.235);
    color.assign(mix(color, blown, max(run, air.storm.mul(0.3).mul(smoothstep(0.45, 0.75, slow.r)))));
    surface.assign(mix(surface, loose.mul(0.6), run.mul(0.8)));

    const calm = smoothstep(90, 12, away).mul(0.8).add(0.2); // far away the relief would only glitter
    return Layers({
      surface: vec3(surface.xy.mul(calm).mul(crust.mul(smooth).oneMinus()), surface.z),
      color,
      roughness: mix(float(0.96), 0.8, crust.mul(run.oneMinus())),
    });
  })().toVar();

  const slope = layers.get('surface').xy,
    n = normalLocal;
  material.colorNode = layers.get('color');
  material.roughnessNode = layers.get('roughness');
  material.normalNode = transformNormalToView(vec3(n.x.sub(slope.x), n.y, n.z.sub(slope.y)).normalize());
  material.receivedShadowNode = Fn(([shadow]) => shadow.mul(air.sunlit()));
  // the ground is open where the cistern goes down
  const { cistern: C } = LAYOUT,
    q = p.sub(vec2(C.x, C.z)),
    inHall = q.length().lessThan(C.radius + 0.4),
    inStairs = abs(q.y)
      .lessThan(C.steps.width / 2 + 0.2)
      .and(q.x.greaterThan(-C.steps.to))
      .and(q.x.lessThan(0));
  material.maskNode = inHall.or(inStairs).not();
  return material;
}

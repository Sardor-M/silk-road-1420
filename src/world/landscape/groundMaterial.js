import * as THREE from 'three/webgpu';
import {
  Fn,
  If,
  struct,
  attribute,
  vec2,
  vec3,
  float,
  texture,
  positionWorld,
  normalLocal,
  transformNormalToView,
  cameraPosition,
  mix,
  smoothstep,
  clamp,
  max,
  rotate,
  specularF90,
} from 'three/tsl';
import { SOIL, loadGroundTiles } from '../../nature/tiles.js';

/** Full range of the surface files in mm, as in tools/landscape and tools/nature. */
const HEIGHTS = { prints: 50, ruts: 90, brick: 40 };
const SOILS = {
  earth: { size: 1.6, deep: 36 },
  dust: { size: 1.9, deep: 40 },
  gravel: { size: 1.6, deep: 56 },
  litter: { size: 1.7, deep: 40 },
  mud: { size: 1.5, deep: 40 },
  grit: { size: 0.3, deep: 9 },
  turf: { size: 1.6, deep: 40 },
};
/** Turns and shifts, so that the tiles of the soils never lie in step. */
const TURNS = { earth: 0, dust: 0.9, gravel: 2.1, litter: 0.35, mud: 1.3, grit: 0.6, turf: 2.7 };

/** Turns a surface file's colours back into (slope x, slope y, height in mm). */
const unpack = (t, depth) => {
  const s = t.rg.mul(2).sub(1);
  return vec3(s.div(max(s.mul(s).oneMinus(), 0.02).sqrt()), t.b.sub(0.5).mul(depth));
};

const Layers = struct({ surface: 'vec3', color: 'vec3', roughness: 'float', bare: 'float', wet: 'float' }, 'GroundLayers');

/** Loads the files made by tools/landscape and tools/nature. They are not flipped, so texture y runs with world z. */
export async function loadGroundTextures(assets, detail = 2) {
  const load = async (name, kind) => {
    const t = await assets.texture(`textures/landscape/${name}.webp`, { kind, large: true });
    t.flipY = false;
    return t;
  };
  const [tiles, earthColor, earth, sand, prints, ruts, brickColor, brick, track] = await Promise.all([
    loadGroundTiles(detail),
    load('earth-color', 'color'),
    load('earth-surface', 'data'),
    load('sand-surface', 'data'),
    load('prints-surface', 'data'),
    load('ruts-surface', 'data'),
    load('brick-color', 'color'),
    load('brick-surface', 'data'),
    load('track-surface', 'data'),
  ]);
  return { tiles, detail, earthColor, earth, sand, prints, ruts, brickColor, brick, track };
}

/**
 * Trodden loess for eyes 1.6 m above it. Six soils lie over each other by height, so dust fills the hollows between
 * stones; hooves, cart ruts, worn brick, damp earth and puddles come on top. The geometry says where, in three attributes:
 *   zone = drifted sand, traffic, brick, damp      trackA, trackB = distance beside and along up to three cart tracks
 * `green` is an optional node, 0..1, for ground under grass.
 */
export function createGroundMaterial(tex, sky, { green = null } = {}) {
  const material = new THREE.MeshStandardNodeMaterial({ metalness: 0 }),
    { tiles, detail } = tex;
  const zone = attribute('zone', 'vec4'),
    trackA = attribute('trackA', 'vec4'),
    trackB = attribute('trackB', 'vec2');
  const sun = sky.uniforms.sunDir,
    world = positionWorld.xz;
  const toEye = cameraPosition.sub(positionWorld),
    away = toEye.length();

  /** One soil at a point: slopes in world directions with the height in mm, and the colour. */
  const at = (name, p, scale = 1) =>
    rotate(p, float(TURNS[name]))
      .div(SOILS[name].size * scale)
      .add(vec2(TURNS[name] * 0.37, TURNS[name] * 0.71));
  const soil = (name, p, scale = 1) => {
    const uv = at(name, p, scale),
      paint = texture(tiles.color, uv).depth(SOIL[name]);
    const s = texture(tiles.slope, uv).depth(SOIL[name]).rg.mul(2).sub(1);
    const slope = rotate(s.div(max(s.mul(s).oneMinus(), 0.02).sqrt()), float(-TURNS[name]));
    return { color: paint.rgb, surface: vec3(slope, paint.a.sub(0.5).mul(SOILS[name].deep)) };
  };
  const heightOf = (name, p, level) =>
    texture(tiles.color, at(name, p))
      .depth(SOIL[name])
      .level(level)
      .a.sub(0.5)
      .mul(SOILS[name].deep / 1000);
  /** A picture laid over the world: turned by `angle`, one tile every `size` metres. */
  const lay = (t, p, size, angle, offset, depth) => {
    const uv = rotate(p, float(angle))
        .div(size)
        .add(vec2(...offset)),
      s = unpack(texture(t, uv), depth);
    return { uv, surface: vec3(rotate(s.xy, float(-angle)), s.z) };
  };

  // slow noise, read from the soils themselves at a very large scale
  const slowly = (p, name) => texture(tiles.color, p).depth(SOIL[name]).a;
  const patches = Fn(() => {
    const a = slowly(world.div(47), 'dust').sub(0.5);
    const b = slowly(world.yx.div(173).add(0.37), 'dust').sub(0.5);
    const c = slowly(world.div(19).add(0.61), 'dust').sub(0.5);
    return vec3(a, b, c);
  })().toVar();
  const edge = patches.x.mul(1.5).add(patches.y);
  const stony = smoothstep(0.02, 0.3, patches.z.mul(1.5).add(patches.y).add(0.1).sub(zone.y.mul(0.1)));

  /** Looks a little under or over the surface near the eye, so that stones stand up from the ground. */
  const shifted = Fn(() => {
    const p = world.toVar();
    if (detail < 2) return p;
    If(away.lessThan(7), () => {
      const view = toEye.div(away),
        slide = view.xz.div(view.y.max(0.25)),
        fade = smoothstep(7, 3.5, away),
        level = away.mul(0.45);
      for (let i = 0; i < 4; i++) {
        const h = mix(heightOf('earth', p, level), heightOf('gravel', p, level), stony).toVar();
        p.assign(mix(p, world.sub(slide.mul(h.mul(-1)).mul(fade)), 0.6));
      }
    });
    return p;
  })().toVar();

  const layers = Fn(() => {
    const p = shifted;
    // earth: two copies at different turns, swapped in patches, so that no repeat shows
    const earth = soil('earth', p),
      other = soil('earth', p.yx.add(3.7), 1.31);
    const swap = smoothstep(-0.1, 0.1, edge.add(earth.surface.z.sub(other.surface.z).mul(0.006))).toVar();
    const surface = mix(earth.surface, other.surface.yxz, swap).toVar(),
      color = mix(earth.color, other.color, swap).toVar();

    /** Lays another soil on top: it wins where its weight and height together stand higher. */
    const cover = (name, weight, firm = 0.022) => {
      const s = soil(name, p),
        k = smoothstep(-0.16, 0.16, weight.sub(0.5).mul(1.6).add(s.surface.z.sub(surface.z).mul(firm))).toVar();
      surface.assign(mix(surface, s.surface, k));
      color.assign(mix(color, s.color, k));
      return k;
    };
    cover('gravel', stony.mul(0.86));
    const busy = smoothstep(0.05, 0.55, zone.y.add(edge.mul(0.6))).toVar();
    if (detail > 0) cover('litter', smoothstep(0.05, 0.4, patches.x.mul(1.1).sub(patches.z.mul(1.3)).add(busy.mul(0.16))).mul(0.8));
    if (green) cover('turf', green);
    cover(
      'mud',
      smoothstep(0.16, 0.34, zone.w.add(patches.z.mul(0.3)))
        .mul(smoothstep(0.8, 0.52, zone.w))
        .mul(0.9),
    );
    color.mulAssign(patches.y.mul(1.2).add(patches.x.mul(0.6)).add(1.0));

    // feet and hooves, thicker where people walk
    const p1 = lay(tex.prints, p, 7, 0.12, [0, 0], HEIGHTS.prints).surface;
    const p2 = lay(tex.prints, p, 8.3, 1.75, [0.4, 0.2], HEIGHTS.prints).surface;
    const crossing = smoothstep(0.36, 0.58, zone.y.sub(edge.mul(0.8)));
    const steps = p1.mul(busy).add(p2.mul(crossing)).toVar();
    surface.addAssign(steps);

    // cart tracks
    const rut = vec3(0).toVar();
    const addTrack = (side, along) => {
      const inside = smoothstep(1.45, 1.1, side.abs());
      const s = unpack(texture(tex.ruts, vec2(side.div(3).add(0.5), along.div(6))), HEIGHTS.ruts);
      // slopes across and along the track, turned to the world by the gradient of the track's own distance
      const gx = side.dFdx(),
        gy = side.dFdy(),
        px = world.dFdx(),
        py = world.dFdy();
      const det = px.x.mul(py.y).sub(px.y.mul(py.x));
      const across = vec2(gx.mul(py.y).sub(gy.mul(px.y)), gy.mul(px.x).sub(gx.mul(py.x)))
        .mul(det.sign())
        .add(vec2(1e-5, 0))
        .normalize();
      const forward = vec2(across.y.negate(), across.x);
      rut.addAssign(vec3(across.mul(s.x).add(forward.mul(s.y)), s.z).mul(inside));
    };
    addTrack(trackA.x, trackA.y);
    addTrack(trackA.z, trackA.w);
    addTrack(trackB.x, trackB.y);
    surface.addAssign(rut.mul(vec3(0.85, 0.85, 1)));

    // loose dust settles in hollows and hides what is under it
    const d = soil('dust', p);
    const deep = smoothstep(0.5, 0.92, zone.x.add(edge.mul(0.9)).sub(surface.z.mul(0.014))).toVar();
    const film = smoothstep(0.15, 0.8, zone.x.add(edge.mul(0.7)).sub(surface.z.mul(0.03))).mul(0.45);
    const dustColor = d.color.mul(patches.x.mul(0.35).add(0.94)).toVar();
    color.assign(mix(color, dustColor, max(film, deep.mul(0.92))));
    surface.assign(mix(surface, d.surface.add(surface.mul(vec3(0.35, 0.35, 0.5))), deep));

    // darker where feet and wheels have pressed, paler on the pushed-up rims
    color.mulAssign(clamp(steps.z.mul(0.021).add(rut.z.mul(0.011)).add(1), 0.66, 1.12));

    // worn brick, broken up at its edge and half buried in dust
    const br = lay(tex.brick, p, 3.2, 0, [0, 0], HEIGHTS.brick);
    const laid = smoothstep(0.42, 0.6, zone.z.add(edge.mul(0.55)).add(br.surface.z.mul(0.012))).toVar();
    const dusty = smoothstep(0.35, 1.05, zone.x.add(edge.mul(1.3)).add(0.18).sub(br.surface.z.mul(0.045)))
      .mul(0.85)
      .toVar();
    color.assign(mix(color, mix(texture(tex.brickColor, br.uv).rgb, dustColor, dusty), laid));
    surface.assign(
      mix(surface, br.surface.mul(vec3(vec2(dusty.oneMinus().mul(0.75).add(0.25)), 1)).add(d.surface.mul(dusty).mul(0.4)), laid),
    );

    // single grains, for the last metres before the eye
    if (detail > 0) {
      const g = soil('grit', p),
        near = smoothstep(5.5, 1.5, away).toVar();
      surface.addAssign(g.surface.mul(vec3(0.75, 0.75, 1)).mul(near));
      color.mulAssign(mix(vec3(1), g.color.mul(4.6), near.mul(0.55)));
    }

    // damp soil is dark and dull, then it shines, then water stands in the hollows
    const wet = smoothstep(0.1, 0.9, zone.w.add(edge.mul(0.4))).toVar();
    const pool = smoothstep(0.0, 2.5, zone.w.sub(0.84).mul(90).add(patches.z.mul(20)).sub(surface.z))
      .mul(smoothstep(0.8, 0.88, zone.w))
      .toVar();
    color.mulAssign(mix(vec3(1), vec3(0.47, 0.43, 0.39), wet));
    color.assign(mix(color, color.mul(0.45), pool));
    surface.assign(mix(surface, vec3(0), pool));
    const roughness = mix(mix(mix(float(0.96), 0.84, laid.mul(dusty.oneMinus())), 0.58, wet), 0.06, pool);
    color.mulAssign(vec3(1.05, 0.985, 0.9));
    return Layers({ surface, color, roughness, bare: laid.oneMinus().mul(deep.oneMinus()), wet: max(pool, wet.mul(0.35)) });
  })().toVar();

  const slope = layers.get('surface').xy,
    n = normalLocal;
  // loose earth has no smooth surface, so dry ground must not gleam like wet mud under a low sun
  const setupSpecular = material.setupSpecular;
  material.setupSpecular = function (builder) {
    setupSpecular.call(this, builder);
    specularF90.assign(mix(0.12, 1, layers.get('wet')));
  };
  material.colorNode = layers.get('color');
  material.roughnessNode = layers.get('roughness');
  material.normalNode = transformNormalToView(vec3(n.x.sub(slope.x), n.y, n.z.sub(slope.y)).normalize());

  // stones, crumbs and the rims of prints throw their own small shadows, read from the heights toward the sun
  const heightAhead = (reach) => {
    const p = shifted.add(sun.xz.normalize().mul(reach)),
      level = away.mul(0.35);
    const print = texture(tex.prints, rotate(p, float(0.12)).div(7))
      .level(level)
      .b.sub(0.5)
      .mul((HEIGHTS.prints * 0.7) / 1000);
    return mix(heightOf('earth', p, level), heightOf('gravel', p, level), stony)
      .add(print)
      .mul(1000);
  };
  const rise = sun.y.div(sun.xz.length().max(0.05)).mul(1000);
  material.receivedShadowNode = Fn(([shadow]) => {
    const here = heightAhead(0).toVar(),
      reaches = detail > 1 ? [0.005, 0.012, 0.028, 0.06] : [0.015, 0.05];
    const blocked = reaches.map((r) => smoothstep(0, 2.6, heightAhead(r).sub(here).sub(rise.mul(r)))).reduce((a, b) => max(a, b));
    return shadow.mul(
      blocked
        .mul(0.7)
        .mul(layers.get('bare'))
        .mul(smoothstep(26, 9, away))
        .oneMinus(),
    );
  });
  return material;
}

import * as THREE from 'three/webgpu';
import {
  Fn,
  If,
  attribute,
  cameraPosition,
  clamp,
  float,
  max,
  mix,
  normalLocal,
  positionWorld,
  rotate,
  smoothstep,
  specularF90,
  struct,
  texture,
  transformNormalToView,
  vec2,
  vec3,
} from 'three/tsl';

/** Full range of the height maps in millimetres, as in tools/landscape. */
const HEIGHTS = { earth: 48, sand: 40, prints: 50 };
/** Metres to which small shadows inside the prints and ripples are worked out. */
const FINE = 15;
const SAND = vec3(0.5, 0.395, 0.272),
  SILT_UNDER_WATER = vec3(0.2, 0.158, 0.105);
const REED_TOPS = vec3(0.34, 0.25, 0.14);
const Layers = struct({ surface: 'vec3', color: 'vec3', roughness: 'float', wet: 'float', bare: 'float' }, 'RiverGround');

const unpack = (t, depth) => {
  const s = t.rg.mul(2).sub(1);
  return vec3(s.div(max(s.mul(s).oneMinus(), 0.02).sqrt()), t.b.sub(0.5).mul(depth));
};

/** Four of the pictures made for Samarkand's ground, so they are often in the browser's store already. */
export async function loadGroundTextures(assets) {
  const load = async (name, kind) => {
    const t = await assets.texture(`textures/landscape/${name}.webp`, { kind, large: true });
    t.flipY = false;
    return t;
  };
  const [earthColor, earth, sand, prints] = await Promise.all([
    load('earth-color', 'color'),
    load('earth-surface', 'data'),
    load('sand-surface', 'data'),
    load('prints-surface', 'data'),
  ]);
  return { earthColor, earth, sand, prints };
}

/** Pale river sand, dark silt under the reeds, prints on the track, and a wet margin along the water. */
export function createGroundMaterial(tex, ripples, sky, { fine = true } = {}) {
  const material = new THREE.MeshStandardNodeMaterial({ name: 'river ground', metalness: 0 });
  const soil = attribute('soil', 'vec3'),
    sun = sky.uniforms.sunDir,
    p = positionWorld.xz,
    high = positionWorld.y;
  const away = positionWorld.sub(cameraPosition).length();
  /** One layer of relief: slope in x and z, height in millimetres. */
  const lay = (map, size, angle, offset, depth) => {
    const at = rotate(p, float(angle))
        .div(size)
        .add(vec2(...offset)),
      s = unpack(texture(map, at), depth);
    return { at, surface: vec3(rotate(s.xy, float(-angle)), s.z) };
  };

  const layers = Fn(() => {
    // only the broad shapes of the picture: its finest ones, blown up to 47 m, would show as blots a hand wide
    const footprint = away.mul(away).mul(0.001).div(cameraPosition.y.max(0.5)).add(0.001);
    const broad = (at, size) => texture(tex.earth, at, max(footprint.div(size / 1024).log2(), 4)).b;
    const slow = broad(p.div(47), 47).toVar(),
      slower = broad(p.yx.div(173).add(0.37), 173).toVar();
    const wide = texture(tex.earth, rotate(p, float(0.7)).div(611))
      .b.sub(0.5)
      .toVar();
    const edge = slow.sub(0.5).mul(1.5).add(slower.sub(0.5)).toVar();

    // sand laid down by the river: soft ripples, in patches of two sizes
    const sand = vec3(0).toVar(),
      other = smoothstep(-0.12, 0.12, edge).toVar();
    If(other.lessThan(0.99), () => {
      sand.addAssign(lay(tex.sand, 2.4, 0.5, [0, 0], HEIGHTS.sand).surface.mul(other.oneMinus()));
    });
    If(other.greaterThan(0.01), () => {
      sand.addAssign(lay(tex.sand, 3.7, 1.9, [0.3, 0.6], HEIGHTS.sand).surface.mul(other));
    });
    // feet break the ripples down
    const patches = smoothstep(-0.22, 0.16, slow.add(slower).sub(1)).mul(0.55).add(0.28);
    sand.mulAssign(
      soil.y
        .mul(0.55)
        .mul(smoothstep(-0.05, 0.05, high))
        .oneMinus()
        .mul(patches),
    );
    const shade = sand.z.mul(0.009).add(slow.sub(0.5).mul(0.5)).add(slower.sub(0.5).mul(0.5)).add(wide.mul(0.7)).add(1);
    const color = SAND.mul(shade).toVar(),
      surface = sand.toVar();

    // silt with rotting reed under it
    const cover = smoothstep(0.34, 0.62, soil.x.add(edge.mul(0.35))).toVar();
    If(cover.greaterThan(0.01), () => {
      const earth = lay(tex.earth, 3.4, 0.4, [0, 0], HEIGHTS.earth);
      const silt = texture(tex.earthColor, earth.at)
        .rgb.mul(vec3(0.62, 0.6, 0.56))
        .mul(slow.sub(0.5).mul(0.8).add(wide.mul(0.6)).add(1));
      const share = cover.add(earth.surface.z.mul(0.005).mul(cover.mul(cover.oneMinus()).mul(4))).clamp(0, 1);
      color.assign(mix(color, silt, share));
      surface.assign(mix(surface, earth.surface, share));
    });

    // feet and hooves where people walk, but not under water, where the current fills them
    const tread = soil.y.mul(smoothstep(-0.1, 0.04, high)).toVar(),
      steps = vec3(0).toVar();
    const first = smoothstep(0.12, 0.6, tread.add(edge.mul(0.4))),
      second = smoothstep(0.4, 0.75, tread.sub(edge.mul(0.5)));
    If(first.greaterThan(0.01), () => {
      steps.addAssign(lay(tex.prints, 7, 0.12, [0, 0], HEIGHTS.prints).surface.mul(first));
    });
    If(second.greaterThan(0.01), () => {
      steps.addAssign(lay(tex.prints, 8.3, 1.75, [0.4, 0.2], HEIGHTS.prints).surface.mul(second));
    });
    // prints in dry sand slump, those in damp sand stay sharp
    steps.mulAssign(mix(0.85, 0.5, smoothstep(0.1, 0.3, high)));
    surface.addAssign(steps);
    color.mulAssign(clamp(steps.z.mul(0.021).add(1), 0.66, 1.12)).mulAssign(mix(1, 0.9, tread.mul(cover.oneMinus())));

    // the margin: sand that the water has just left is dark and shining, then only damp, then dry
    const level = high.add(edge.mul(0.05)).toVar(),
      reach = level.add(surface.z.mul(0.0005)).toVar();
    const wet = smoothstep(0.075, 0.005, reach).toVar(),
      damp = smoothstep(0.24, 0.05, reach).toVar();
    // lines of silt left by the falling river
    If(level.lessThan(0.42), () => {
      const lines = texture(ripples, vec2(level.mul(5.2), slow.mul(0.4)))
        .b.sub(0.5)
        .mul(0.9)
        .add(1);
      color.mulAssign(mix(1, lines, smoothstep(0.42, 0.1, level).mul(cover.oneMinus())));
    });
    color.mulAssign(mix(vec3(1), vec3(0.6, 0.555, 0.5), damp)).mulAssign(mix(vec3(1), vec3(0.66, 0.64, 0.62), wet));
    color.assign(mix(color, SILT_UNDER_WATER, smoothstep(0, -0.12, high).mul(0.55)));
    // wet sand is filled level with water, so it lies smoother
    surface.mulAssign(vec3(vec2(mix(1, 0.24, wet)), 1));
    const shines = wet.mul(smoothstep(-0.03, 0.0, high));
    return Layers({ surface, color, roughness: mix(mix(0.96, 0.8, damp), 0.2, shines), wet: shines, bare: wet.oneMinus() });
  })().toVar();

  const slope = layers.get('surface').xy,
    n = normalLocal;
  material.colorNode = layers.get('color');
  material.roughnessNode = layers.get('roughness');
  // seen from high up, a reed bed closes over its ground and its tops hold the sun
  const over = smoothstep(9, 70, cameraPosition.y).mul(smoothstep(0.15, 0.6, soil.z)),
    { sunColor, skyIntensity } = sky.uniforms;
  const tops = texture(tex.earth, p.div(9))
    .b.sub(0.5)
    .mul(1.1)
    .add(texture(tex.earth, p.yx.div(29)).b.sub(0.5))
    .add(1);
  material.emissiveNode = REED_TOPS.mul(tops)
    .mul(over)
    .mul(sunColor.mul(1.5).add(skyIntensity.mul(0.5)));
  material.normalNode = transformNormalToView(vec3(n.x.sub(slope.x), n.y, n.z.sub(slope.y)).normalize());
  // loose sand must not gleam under a low sun, while the wet margin must
  const { setupSpecular } = material;
  material.setupSpecular = function setup(builder) {
    setupSpecular.call(this, builder);
    specularF90.assign(mix(0.1, 0.9, layers.get('wet')));
  };
  if (!fine) return material;

  // low sun: ripples and the rims of prints throw their own small shadows, read from the height maps
  const heightAhead = (reach) => {
    const q = p.add(sun.xz.normalize().mul(reach)),
      at = (size, angle) => rotate(q, float(angle)).div(size);
    return texture(tex.sand, at(2.4, 0.5))
      .b.mul(HEIGHTS.sand)
      .add(texture(tex.prints, at(7, 0.12)).b.mul(HEIGHTS.prints).mul(soil.y));
  };
  const rise = sun.y.div(sun.xz.length().max(0.05)).mul(1000);
  material.receivedShadowNode = Fn(([shadow]) => {
    const blocked = float(0).toVar();
    If(away.lessThan(FINE).and(shadow.r.greaterThan(0.01)), () => {
      const here = heightAhead(0).toVar();
      for (const r of [0.02, 0.06]) blocked.assign(max(blocked, smoothstep(0, 4, heightAhead(r).sub(here).sub(rise.mul(r)))));
      blocked.mulAssign(smoothstep(FINE, FINE * 0.6, away));
    });
    return shadow.mul(blocked.mul(0.6).mul(layers.get('bare')).oneMinus());
  });
  return material;
}

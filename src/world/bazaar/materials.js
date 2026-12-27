import * as THREE from 'three/webgpu';
import {
  attribute,
  clamp,
  float,
  int,
  max,
  mix,
  mx_noise_float,
  normalMap,
  normalView,
  normalWorld,
  normalWorldGeometry,
  positionGeometry,
  positionViewDirection,
  positionWorld,
  sin,
  smoothstep,
  step,
  texture,
  time,
  uniform,
  uniformArray,
  uv,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import { keepStill } from '../../core/copies.js';
import { download } from '../../core/download.js';
import { loadCloseUps } from '../../surfaces/textures.js';
import { weather } from '../../surfaces/weather.js';
import { STREET } from './plan.js';
import { LAYER_INDEX, LAYER_NAMES, LAYERS, pictureOf } from './layers.js';
import { reflectStreet } from './reflection.js';

const LIST = LAYER_NAMES.map((name) => LAYERS[name]);

/** Strength of the relief of each picture. */
const BUMP = Object.fromEntries(LAYER_NAMES.map((name) => [pictureOf(name), LAYERS[name].bump]));

const FOLDER = `${import.meta.env.BASE_URL}textures/bazaar/`;

/** The slope of a height map as two bytes per pixel, 0..255 for -1..1. */
function writeSlope(height, size, strength, out, start) {
  const last = size - 1,
    k = strength / 2040;
  for (let y = 0, o = start; y < size; y++) {
    const up = ((y - 1) & last) * size,
      mid = y * size,
      down = ((y + 1) & last) * size;
    for (let x = 0; x < size; x++, o += 2) {
      const l = (x - 1) & last,
        r = (x + 1) & last,
        h = (row, column) => height[(row + column) * 4];
      const dx = (h(up, r) + 2 * h(mid, r) + h(down, r) - h(up, l) - 2 * h(mid, l) - h(down, l)) * k;
      const dy = (h(down, l) + 2 * h(down, x) + h(down, r) - h(up, l) - 2 * h(up, x) - h(up, r)) * k;
      const n = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      out[o] = (-dx * n * 0.5 + 0.5) * 255 + 0.5;
      out[o + 1] = (-dy * n * 0.5 + 0.5) * 255 + 0.5;
    }
  }
}

function arrayTexture(data, size, count, format, colorSpace) {
  return Object.assign(keepStill(new THREE.DataArrayTexture(data, size, size, count)), {
    format,
    colorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    anisotropy: 8,
    needsUpdate: true,
  });
}

/**
 * Reads the layers into two texture arrays, colour + relief height and surface slope, and adds the close-up detail.
 * `only` names the layers a place uses; the others are neither downloaded nor kept in graphics memory.
 */
export async function loadLayers({ detail = 2, only = LAYER_NAMES } = {}) {
  // mud brick shows where plaster has fallen off, so it always comes along
  const names = [...new Set([...only, 'brickmud'].map(pictureOf))];
  const size = detail >= 2 ? 1024 : 512,
    px = size * size;
  const colour = new Uint8Array(px * 4 * names.length),
    slope = new Uint8Array(px * 2 * names.length);
  const g = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true });
  const read = async (file) => {
    const blob = await download(`${FOLDER}${file}.webp`, 'blob');
    const image = await createImageBitmap(blob, { resizeWidth: size, resizeHeight: size, colorSpaceConversion: 'none' });
    return () => {
      g.drawImage(image, 0, 0);
      image.close();
      return g.getImageData(0, 0, size, size).data;
    };
  };
  const closeUps = detail > 0 ? loadCloseUps({ detail }) : {};
  await Promise.all(
    names.map(async (name, slot) => {
      const [paint, relief] = await Promise.all([read(name), read(`${name}-h`)]);
      colour.set(paint(), slot * px * 4);
      const h = relief();
      for (let i = 0, o = slot * px * 4 + 3; i < px; i++, o += 4) colour[o] = h[i * 4];
      writeSlope(h, size, BUMP[name] * (size / 1024), slope, slot * px * 2);
    }),
  );
  return {
    colour: arrayTexture(colour, size, names.length, THREE.RGBAFormat, THREE.SRGBColorSpace),
    slope: arrayTexture(slope, size, names.length, THREE.RGFormat, THREE.NoColorSpace),
    slots: LAYER_NAMES.map((name) => Math.max(0, names.indexOf(pictureOf(name)))),
    ...(await closeUps),
  };
}

/**
 * Standard lighting with three additions: lamps are dimmed where the street's light volume says something is in
 * the way, cloth also shows the light behind it, and loose fibres catch light that passes over them.
 */
class BazaarLighting extends THREE.PhysicalLightingModel {
  constructor({ lampShare, throughNode = null, sheenNode = null }) {
    super();
    Object.assign(this, { lampShare, throughNode, sheenNode });
  }

  direct(input, builder) {
    const fromSun = input.lightNode?.light?.isDirectionalLight;
    const lightColor = fromSun ? input.lightColor : input.lightColor.mul(this.lampShare),
      { directDiffuse } = input.reflectedLight;
    super.direct({ ...input, lightColor }, builder);
    if (this.sheenNode) {
      const flat = normalView.dot(positionViewDirection).abs().oneMinus().max(0).pow(3);
      directDiffuse.addAssign(this.sheenNode.mul(lightColor).mul(flat).mul(normalView.dot(input.lightDirection).max(0)).mul(0.3183));
    }
    if (this.throughNode) {
      const behind = normalView.dot(input.lightDirection).negate().max(0).mul(0.8).add(0.06);
      directDiffuse.addAssign(this.throughNode.mul(lightColor).mul(behind).mul(0.3183));
    }
  }
}
class BazaarMaterial extends THREE.MeshStandardNodeMaterial {
  setupLightingModel() {
    return new BazaarLighting(this);
  }
}

/** The painted layer alone, for computers that cannot afford the close-up detail. */
function plain({ layers, layer }) {
  const slot = uniformArray(layers.slots, 'int').element(layer);
  const paint = texture(layers.colour, uv()).depth(slot).toVar(),
    slope = texture(layers.slope, uv()).depth(slot).rg.mul(2).sub(1);
  return {
    colour: paint.rgb,
    slope: slope.div(slope.dot(slope).oneMinus().max(0.05).sqrt()),
    high: paint.a,
    rough: float(0),
    glazed: float(0),
  };
}

/**
 * The materials shared by the whole bazaar. Shapes carry their own look in three attributes:
 *   tint  = colour, glow      props = layer, roughness, metal (care on mud), sway      rim = place on the face, see kit/batch.js
 * `place` is where stains and wear are looked up. A thing that moves must take them along, so it gives another point.
 */
export function createMaterials({ layers, light, sunDirection, centre, place = positionWorld }) {
  const lampLevel = uniform(1),
    wind = uniform(1);
  const skyFill = uniform(new THREE.Color(0, 0, 0)),
    sunFill = uniform(new THREE.Color(0, 0, 0));
  const tint = attribute('tint', 'vec4'),
    props = attribute('props', 'vec4');
  const perLayer = (read) => uniformArray(LIST.map(read)).element(layer);

  const layer = int(varying(props.x.mul(255)).add(0.5));
  const gloss = props.y.mul(2);
  const isMud = perLayer((l) => (l.mud ? 1 : 0)),
    metal = props.z.mul(isMud.oneMinus());
  const seen = light.at(positionWorld.add(normalWorldGeometry.mul(0.35))).toVar();
  // no rain reaches the inside of a shop, so its plaster stays whole
  const care = max(props.z.mul(isMud), smoothstep(0.3, 0.1, seen.r).mul(0.8));
  const surface = layers.grain
    ? weather({
        layers,
        list: LIST,
        layer,
        under: LAYER_INDEX.brickmud,
        at: uv(),
        gloss,
        care,
        open: seen.r,
        sun: sunDirection,
        place,
        fine: layers.colour.image.width >= 1024,
      })
    : plain({ layers, layer });
  const dye = tint.rgb.mul(tint.rgb).mul(1.5);

  // broad stains so that no two walls match, and dust gathering near the ground
  const streak = mx_noise_float(place.mul(vec3(2.6, 0.35, 2.6)));
  const stain = mx_noise_float(place.mul(0.55))
    .mul(0.17)
    .add(streak.mul(layers.grain ? 0.06 : 0.15))
    .mul(metal.oneMinus())
    .add(1);
  const foot = smoothstep(0.9, 0.0, positionWorld.y.add(streak.mul(0.45)))
    .mul(0.26)
    .mul(metal.oneMinus());
  const colour = mix(surface.colour.mul(dye).mul(stain), vec3(0.3, 0.215, 0.14), foot).toVar();

  // under the benches and against the foot of the shop floors, where the light volume is too coarse
  const across = positionWorld.x.sub(STREET.x).abs(),
    inNook = smoothstep(3.3, 3.42, across).mul(smoothstep(3.8, 3.7, across));
  const nook = inNook
    .mul(smoothstep(0.62, 0.3, positionWorld.y))
    .mul(step(STREET.endZ, positionWorld.z))
    .mul(0.7)
    .oneMinus();
  const lit = vec4(seen.r, seen.g.mul(nook), seen.b.mul(nook), 1);
  const shade = lit.r.pow(0.75).max(0.05).mul(nook);
  // sunlight that comes down past the awnings and bounces from wall to wall
  const sunShine = sunFill.mul(lit.r.mul(lit.r.oneMinus()).mul(4).add(0.09)).mul(smoothstep(1.0, 0.75, lit.r));
  // under the open sky the scene's own sky light is enough, so the extra blue fades there
  const openSky = (r) => skyFill.mul(r).mul(smoothstep(0.55, 0.95, r).mul(0.86).oneMinus());
  const isLattice = props.x.mul(255).sub(LAYER_INDEX.lattice).abs().lessThan(0.5);
  const flicker = sin(time.mul(9).add(positionWorld.x.mul(3)).add(positionWorld.z.mul(5)))
    .mul(0.06)
    .add(1);
  const window = vec3(1.0, 0.3, 0.05)
    .mul(smoothstep(0.35, 0.12, surface.high))
    .mul(0.55);
  const flame = colour.mul(9);
  const glow = isLattice.select(window, flame).mul(tint.a).mul(flicker).mul(lampLevel);

  // the wind lifts anything with sway; hanging things swing more at the free end
  const p = positionGeometry,
    s = props.w;
  const gust = sin(time.mul(0.31).add(p.z.mul(0.05)))
    .mul(0.4)
    .add(0.8)
    .mul(wind);
  const push = vec3(
    sin(time.mul(1.7).add(p.z.mul(0.9)).add(p.y.mul(1.3)))
      .mul(0.6)
      .add(sin(time.mul(3.9).add(p.x.mul(2.3))).mul(0.25)),
    sin(time.mul(2.3).add(p.x.mul(1.7)).add(p.z.mul(1.1)))
      .mul(0.7)
      .add(sin(time.mul(5.3).add(p.z.mul(3.1))).mul(0.2)),
    sin(time.mul(1.3).add(p.x.mul(1.1)).add(p.y.mul(0.8))).mul(0.6),
  )
    .mul(gust)
    .mul(s)
    .mul(0.11);
  const moved = p.add(push);

  function common(m) {
    m.normalNode = normalMap(vec3(surface.slope, 1).normalize().mul(0.5).add(0.5));
    const rough = mix(
      perLayer((l) => l.rough[0]),
      perLayer((l) => l.rough[1]),
      surface.high,
    ).add(surface.rough);
    m.roughnessNode = clamp(rough.mul(gloss), 0.05, 1);
    m.sheenNode = colour
      .add(0.03)
      .mul(perLayer((l) => l.sheen ?? 0))
      .mul(2);
    m.positionNode = moved;
    m.aoNode = shade;
    m.lampShare = lit.b;
    return m;
  }
  const solid = common(new BazaarMaterial({ name: 'bazaar' }));
  solid.colorNode = colour;
  solid.metalnessNode = metal;
  // a lantern hangs right beside its own light, which would burn it out to a white flame
  solid.lampShare = lit.b.mul(tint.a.mul(props.w).greaterThan(0).select(0.05, 1));
  const upward = normalWorldGeometry.y.mul(0.5).add(0.5);
  const soft = light.bounceOn(normalWorld).mul(lampLevel).mul(nook).add(openSky(lit.r).mul(upward)).add(sunShine);
  const mirrored = reflectStreet({ centre, lamps: light.bounce(seen).mul(lampLevel), sun: sunFill, sky: skyFill }).mul(
    smoothstep(0.98, 0.8, seen.r),
  );
  const flat = normalView.dot(positionViewDirection).abs().oneMinus().max(0);
  const polished = mix(colour.mul(1.45), vec3(1), flat.pow(5).mul(0.6));
  const mirror = mix(vec3(flat.pow(4).mul(0.6).add(0.05).mul(surface.glazed)), polished, metal);
  solid.emissiveNode = glow.add(colour.mul(soft).mul(metal.mul(0.97).oneMinus())).add(mirrored.mul(mirror));

  const cloth = common(new BazaarMaterial({ name: 'bazaar cloth', side: THREE.DoubleSide }));
  cloth.colorNode = colour;
  cloth.metalnessNode = float(0);
  cloth.throughNode = colour.mul(colour.add(0.25)).mul(0.9);
  // the sun's shadow is looked up just in front of the cloth, so that it does not shade itself
  cloth.receivedShadowPositionNode = positionWorld.add(sunDirection.mul(0.3));
  const above = light.at(positionWorld.add(vec3(0, 0.7, 0))).r;
  const fromRoom = light.bounce(lit).mul(lampLevel).add(sunShine);
  cloth.emissiveNode = colour.mul(colour.add(0.2)).mul(openSky(above)).add(colour.mul(fromRoom));

  /** Gives a material of another module the light of the street. `wet`: its smooth parts are water and mirror the street. */
  function lightInStreet(m, { wet = false } = {}) {
    const { aoNode, colorNode, emissiveNode, roughnessNode } = m;
    const albedo = colorNode ? vec3(colorNode) : vec3(0.45, 0.33, 0.22);
    const warm = albedo.mul(light.bounceOn(normalWorld).mul(lampLevel).add(sunShine));
    m.aoNode = aoNode ? aoNode.mul(shade) : shade;
    const water = wet ? mirrored.mul(flat.pow(4).mul(0.9).add(0.04)).mul(smoothstep(0.5, 0.1, roughnessNode)) : 0;
    m.emissiveNode = (emissiveNode ? emissiveNode.add(warm) : warm).add(water);
    m.setupLightingModel = () => new BazaarLighting({ lampShare: lit.b });
    return m;
  }
  const inStreet = (material) => lightInStreet(material.clone());
  return { solid, cloth, inStreet, lightInStreet, lampLevel, skyFill, sunFill, wind };
}

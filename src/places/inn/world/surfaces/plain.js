import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { SOIL } from '../../../../nature/tiles.js';
import { fbm } from '../../../../world/landscape/noise.js';
import { PLAIN } from './plain-map.js';

const { attribute, cameraPosition, float, min, mix, positionWorld, smoothstep, texture, vec2, vec3 } = TSL;

const MAP = { size: 256, reach: 1500, x: 0, z: -170 };

/** Pale and dark ground and patches of growth over the whole plain, in one picture that never repeats. */
function soilMap() {
  const { size, reach, x, z } = MAP,
    data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const px = x + ((i + 0.5) / size - 0.5) * reach,
        pz = z + ((j + 0.5) / size - 0.5) * reach;
      const soil = fbm(px / 95, pz / 95, 4, 81),
        growth = fbm(px / 38, pz / 38, 3, 82);
      data.set([127 + 150 * soil, 127 + 150 * growth, 0, 255], (j * size + i) * 4);
    }
  }
  const map = new THREE.DataTexture(data, size, size);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

/**
 * The steppe around the inn. From the air the small soil tiles would show as a grid, so far from the eye they give way
 * to their mean colour, shaded by maps of the whole plain. The worn road, the crests and the dry beds stay pale at any distance.
 */
export function moonlitPlain(material, tiles, shape, nightLevel) {
  const world = positionWorld.xz,
    away = cameraPosition.sub(positionWorld).length(),
    paved = attribute('zone', 'vec4').z,
    ruts = attribute('trackA', 'vec4'),
    detour = attribute('trackB', 'vec2');
  const open = smoothstep(0.55, 0.25, paved);
  const far = smoothstep(18, 62, away).mul(open).toVar();
  const over = ({ x, z, reach }) => world.sub(vec2(x, z)).div(reach).add(0.5);
  const at = over(PLAIN),
    rim = at.sub(0.5).abs(),
    inside = smoothstep(0.5, 0.4, rim.x.max(rim.y)),
    land = texture(shape, at).toVar();
  const pale = land.a.mul(inside),
    slope = land.rg
      .sub(0.5)
      .mul(2 * PLAIN.steepest)
      .mul(inside);

  const mean = (name) => texture(tiles.color, world).depth(SOIL[name]).level(12).rgb;
  const soil = texture(soilMap(), over(MAP)).toVar();
  const shade = soil.r.sub(0.5).mul(inside),
    growth = smoothstep(0.5, 0.75, soil.g).mul(inside);
  const rut = smoothstep(1.7, 0.6, min(min(ruts.x.abs(), ruts.z.abs()), detour.x.abs())),
    road = smoothstep(4.6, 2.2, ruts.x.add(ruts.z).mul(0.5).abs())
      .max(smoothstep(2.2, 0.9, detour.x.abs()))
      .mul(smoothstep(-425, -320, world.y));
  const worn = road.mul(0.5).add(rut.mul(0.15)).max(pale.mul(0.5)).mul(open);
  const calm = mix(mean('earth'), mean('dust'), smoothstep(-0.25, 0.25, shade))
    .mul(shade.mul(0.7).add(0.95))
    .mul(mix(vec3(1), vec3(0.62, 0.68, 0.58), growth.mul(road.max(pale).oneMinus())));
  const earth = mix(material.colorNode, calm, far).mul(worn.add(mix(1, 0.86, open)));
  // by moonlight the eye loses the brown of the soil
  material.colorNode = mix(earth, vec3(0.92, 1, 1.1).mul(TSL.luminance(earth)), nightLevel.mul(open).mul(0.5));
  material.roughnessNode = mix(material.roughnessNode, float(0.95), far);
  // a little steeper than it is, as low light draws it
  const lie = vec3(slope.x.mul(-1.25), 1, slope.y.mul(-1.25)).normalize();
  material.normalNode = mix(material.normalNode, TSL.transformNormalToView(lie), far.mul(0.9)).normalize();
  const mist = land.b
    .mul(inside)
    .mul(smoothstep(14, 110, away))
    .mul(nightLevel);
  material.emissiveNode = (material.emissiveNode ?? vec3(0)).add(vec3(0.0065, 0.0092, 0.0135).mul(mist));
  return material;
}

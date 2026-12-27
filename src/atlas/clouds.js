import * as THREE from 'three/webgpu';
import {
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  clamp,
  dot,
  exp,
  float,
  Fn,
  fract,
  If,
  length,
  Loop,
  max,
  mix,
  normalize,
  positionGeometry,
  screenCoordinate,
  smoothstep,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { RADIUS, toLocal } from './earth.js';
import { airBetween, toScreen } from './ground.js';

const LOW = 7,
  HIGH = 15; // kilometres; higher than real clouds, so that their shadows part from them when seen from space

/** Fair-weather clouds over the whole map, with a real thickness, and the shadows they throw. */
export function createClouds(noise, light, { steps }) {
  const l = light.u,
    u = { wind: uniform(new THREE.Vector2()), cover: uniform(0.47), strength: uniform(1), whole: uniform(0) },
    map = texture(noise);

  /**
   * How thick the cloud is over a spot: 0 in the open, up to about 0.6 in the middle. The road is kept clearer than the rest,
   * and so is all of Uzbekistan while the visitor sees it as a whole.
   */
  const thickness = Fn(([spot]) => {
    const p = spot.add(u.wind),
      weather = map.sample(p.mul(0.00074).add(0.31)).b;
    const shape = map
      .sample(p.mul(0.0034))
      .r.mul(0.62)
      .add(map.sample(p.mul(0.0127)).r.mul(0.38));
    const road = exp(length(spot).div(250).pow(2).negate()).mul(0.13);
    const country = exp(
      length(spot.add(vec2(285, 85)).div(vec2(800, 500)))
        .pow(4)
        .negate(),
    )
      .mul(0.34)
      .mul(u.whole);
    return shape.add(weather.sub(0.5).mul(1.0)).sub(u.cover.oneMinus().mul(0.42).add(0.42)).sub(road).sub(country);
  });
  const shadow = Fn(([point]) => {
    const spot = point.xz.add(l.sun.xz.mul(float(11).div(max(l.sun.y, 0.3))));
    return smoothstep(0.02, 0.2, thickness(spot)).mul(0.56).mul(u.strength).oneMinus();
  });

  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const point = varying(positionGeometry);
  material.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(point, 1));
  const shade = Fn(() => {
    const view = normalize(point.sub(cameraPosition)),
      upward = normalize(point.add(vec3(0, RADIUS, 0))),
      fall = max(dot(view, upward).negate(), 0.12);
    const step = view.mul(
      float(HIGH - LOW)
        .div(fall)
        .div(steps),
    );
    // each pixel starts a little deeper than its neighbour, which turns the edges of the steps into fine grain
    const start = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189))
        .mul(mix(1, 0.2, u.whole))
        .toVar(),
      at = point.add(step.mul(start)).toVar(),
      seen = float(1).toVar(),
      glow = float(0).toVar();
    const sideways = l.sun.xz.mul(5);
    Loop(steps, ({ i }) => {
      const level = float(i).add(start).div(steps).oneMinus();
      const thick = thickness(at.xz).toVar();
      If(thick.greaterThan(level.mul(0.26)), () => {
        const wisp = map.sample(at.xz.add(u.wind).mul(0.041)).g.sub(0.5).mul(0.13);
        const dense = smoothstep(0, 0.12, thick.add(wisp).sub(level.mul(level).mul(0.3))).mul(0.85);
        const toSun = max(thickness(at.xz.add(sideways)).sub(level.mul(0.26)), 0);
        glow.addAssign(seen.mul(dense).mul(exp(toSun.mul(-7)).mul(level.mul(0.6).add(0.42))));
        seen.mulAssign(dense.oneMinus());
      });
      at.addAssign(step);
    });
    const alpha = seen.oneMinus().toVar(),
      bright = glow.div(max(alpha, 0.001));
    const colour = l.shade.mul(0.66).add(l.light.mul(bright).mul(0.86)),
      clear = exp(airBetween(point).mul(0.8).negate());
    const high = length(cameraPosition.add(vec3(0, RADIUS, 0))).sub(RADIUS + HIGH);
    return vec4(toScreen(mix(l.haze.mul(0.78), colour, clear).mul(l.power)), alpha.mul(u.strength).mul(clamp(high.div(9), 0, 1)));
  })();
  material.colorNode = shade.rgb;
  material.opacityNode = shade.a;

  const mesh = new THREE.Mesh(shell(), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return { mesh, u, noise: map, shadow };
}

function shell() {
  const [west, east, south, north, across, down] = [40, 98, 22, 58, 96, 64],
    position = [],
    index = [],
    local = [];
  for (let y = 0; y <= down; y++) {
    for (let x = 0; x <= across; x++) {
      position.push(...toLocal(west + ((east - west) * x) / across, north + ((south - north) * y) / down, HIGH, local));
    }
  }
  for (let y = 0; y < down; y++) {
    for (let x = 0; x < across; x++) {
      const a = y * (across + 1) + x,
        b = a + across + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}

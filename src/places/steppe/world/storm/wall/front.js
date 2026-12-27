import * as THREE from 'three/webgpu';
import { uniform, vec3, vec4, mix, smoothstep, dot, output, positionWorld, cameraPosition, texture, exp } from 'three/tsl';
import { WIND } from '../../air.js';

/**
 * Where the front of the storm is. Everything that is drawn reads it here, so that the ground, the grass and the
 * cistern sink into the foot of the wall as it runs over them.
 */
export function createFront(ctx, storm, drift) {
  const front = {
    into: uniform(new THREE.Vector2()),
    along: uniform(new THREE.Vector2()), // level directions: into the cloud, and along its front
    distance: uniform(5000),
    clock: uniform(0),
    tall: uniform(1050),
    shown: uniform(1),
    foot: uniform(new THREE.Color()),
    air: uniform(new THREE.Color()),
    near: uniform(0),
    rolling: false,
    back: false,
  };
  /** 0..1: how far a point has gone under the dust at the foot of the wall. */
  const under = () => {
    const p = positionWorld.xz.sub(cameraPosition.xz),
      rag = texture(drift, vec3(positionWorld.xz.div(210), 0).xy.add(front.clock.mul(0.004)))
        .r.sub(0.5)
        .mul(140);
    const w = dot(p, front.into).sub(front.distance).add(rag).sub(positionWorld.y.mul(4));
    return exp(smoothstep(-260, 60, w).mul(-3.2))
      .oneMinus()
      .mul(1.045)
      .min(1)
      .mul(front.shown)
      .mul(smoothstep(5, 48, p.length())); // the road at the rider's feet always stays in sight
  };
  return Object.assign(front, {
    /** Lets a material sink into the foot of the wall. */
    swallow(material) {
      material.outputNode = vec4(mix(output.rgb, front.foot, under()), output.a);
      return material;
    },
    update(dt) {
      const { distance, behind, at } = storm,
        values = ctx.sky.values,
        day = values.sunIntensity;
      front.back = behind > 0;
      front.clock.value += dt;
      front.shown.value = front.back ? Math.min(1, (at - 1.95) * 6) : THREE.MathUtils.clamp((1.05 - at) / 0.05, 0, 1);
      front.rolling = front.shown.value > 0;
      const s = front.back ? 1 : -1;
      front.into.value.set(WIND.x * s, WIND.y * s);
      front.along.value.set(-front.into.value.y, front.into.value.x);
      front.distance.value = front.back ? behind : distance;
      const sky = values.horizon.map((h, i) => (h * 0.5 + values.zenith[i] * 0.5) * values.skyIntensity),
        grey = sky[0] * 0.3 + sky[1] * 0.5 + sky[2] * 0.2;
      // as it closes over the rider the dark foot turns into the glowing brown of the air inside
      const near = front.back ? 0 : THREE.MathUtils.smoothstep(at, 0.92, 0.995),
        fog = ctx.scene.fog.color,
        air = [fog.r, Math.min(fog.g, fog.r * 0.66), Math.min(fog.b, fog.r * 0.4)];
      front.near.value = near * 0.85;
      front.air.value.setRGB(...air);
      front.foot.value.setRGB(
        ...[0.35, 0.23, 0.135].map((c, i) =>
          THREE.MathUtils.lerp(c * (values.sunColor[i] * day * 0.105 + grey * 0.3 * [1, 0.8, 0.6][i]), air[i], front.near.value),
        ),
      );
    },
  });
}

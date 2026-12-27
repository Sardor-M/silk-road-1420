import * as THREE from 'three/webgpu';
import {
  positionWorld,
  Fn,
  Loop,
  Break,
  If,
  texture3D,
  texture,
  uniform,
  screenUV,
  abs,
  vec2,
  vec3,
  vec4,
  float,
  mix,
  smoothstep,
  clamp,
  max,
  min,
  dot,
  exp,
  pow,
  interleavedGradientNoise,
  screenCoordinate,
} from 'three/tsl';

/** Nearer than this many metres the wall changes too fast to be drawn only every second frame. */
const CLOSE = 500;

/**
 * The wall of dust as a real volume. Rays are marched through a cloud whose front is packed with round heads of dust,
 * into a small picture of its own, which is then laid into the scene at the distance of the front, so that camels,
 * the cistern and the ground stand before it or vanish in it.
 */
export function createVolume(ctx, billow, front, { scale, steps, lightSteps }) {
  // each picture is mixed with the one before it, turned to the new view, so the scattered steps of the rays melt into smooth dust
  const pictures = [0, 1].map(() => new THREE.RenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  const u = {
      eye: uniform(new THREE.Vector3()),
      unproject: uniform(new THREE.Matrix4()),
      frame: uniform(0),
      before: uniform(new THREE.Matrix4()),
      keep: uniform(0),
      laid: uniform(new THREE.Matrix4()),
      now: uniform(new THREE.Vector3()),
    },
    sky = ctx.sky.uniforms,
    sunPower = uniform(1);
  const { along, into, distance, clock, tall } = front;

  /** Noise space: turned, so that no row of heads repeats along the front. */
  const turned = (q) => vec3(dot(q, vec3(0.8, 0.36, 0.48)), dot(q, vec3(-0.55, 0.77, 0.33)), dot(q, vec3(-0.25, -0.53, 0.81)));

  /** Metres inside the cloud (minus: outside) at q = (along the front, up, behind the front). */
  const depthAt = (q, fine, reach = null) => {
    const y = q.y.div(tall),
      rise = vec3(0, clock.mul(-7), clock.mul(2.5));
    // the foot runs ahead, the breast bulges, the top leans back; both ends curve away
    const lean = max(y.sub(0.42), 0)
      .pow(1.7)
      .mul(900)
      .sub(
        smoothstep(0.02, 0.36, y)
          .mul(smoothstep(0.75, 0.36, y))
          .mul(110),
      )
      .add(smoothstep(0.1, 0.0, y).mul(-60));
    const bow = q.x.mul(q.x).div(26000);
    const big = texture3D(billow, turned(q.add(rise)).div(2300)).level(0);
    const d = q.z.sub(lean).sub(bow).sub(240).add(big.r.sub(0.52).mul(600)).add(big.b.sub(0.5).mul(280)).toVar();
    const core = q.z.sub(lean).sub(bow).sub(620); // hollows never go right through
    if (fine) {
      const small = texture3D(billow, turned(q.add(rise.mul(1.7))).div(640)).level(0);
      const grain = texture3D(billow, turned(q.add(rise.mul(2.4))).yzx.div(170))
        .level(0)
        .g.sub(0.5)
        .mul(smoothstep(2600, 500, reach));
      d.addAssign(small.r.sub(0.5).mul(190).add(small.g.sub(0.5).mul(80)).add(grain.mul(46)));
      return vec3(max(d, core), big.r, small.r);
    }
    return vec3(max(d, core), big.r, 0.5);
  };
  // no cloud above this height at a place on the front
  const lid = (x) =>
    tall.mul(
      texture3D(billow, vec3(x.div(9000), 0.31, 0.62))
        .level(0)
        .b.mul(0.55)
        .add(0.72),
    );

  const last = texture(pictures[1].texture);
  const march = Fn(() => {
    const ndc = vec2(screenUV.x.mul(2).sub(1), screenUV.y.mul(-2).add(1)),
      far = u.unproject.mul(vec4(ndc, 1, 1)).toVar();
    const dir = far.xyz.div(far.w).sub(u.eye).normalize().toVar();
    // into the wall's own frame
    const d = vec3(dot(dir.xz, along), dir.y, dot(dir.xz, into)).toVar(),
      sun = vec3(dot(sky.sunDir.xz, along), max(sky.sunDir.y, 0.03), dot(sky.sunDir.xz, into)).normalize().toVar();
    const from = vec3(0, u.eye.y, distance.negate()).toVar();
    const jitter = interleavedGradientNoise(screenCoordinate.xy.add(u.frame.mul(5.588238))).toVar();
    const t = max(float(-560).sub(from.z).div(max(d.z, 0.02)), 0).toVar(),
      sum = vec4(0).toVar(),
      first = float(0).toVar();
    const through = float(1).toVar();

    // rays that reach the ground well before the front; from the air many of the falling ones do not
    const atFront = from.y.add(d.y.mul(max(distance, 150)).div(max(d.z, 0.02)));
    If(
      d.y
        .lessThan(-0.03)
        .and(atFront.lessThan(-20))
        .or(d.z.lessThan(0.02).and(distance.greaterThan(600))),
      () => {
        t.assign(1e6);
      },
    );
    Loop(steps, ({ i }) => {
      If(t.greaterThan(26000).or(through.lessThan(0.02)), () => {
        Break();
      });
      const q = from.add(d.mul(t)).toVar();
      If(q.y.greaterThan(tall.mul(1.5)).and(d.y.greaterThan(0)), () => {
        Break();
      });
      const s = depthAt(q, true, t).toVar(),
        roof = lid(q.x).sub(q.y).add(s.y.sub(0.5).mul(420)).add(s.z.sub(0.5).mul(150)),
        inside = min(s.x, roof).toVar();
      const soft = mix(float(34), 150, smoothstep(0.55, 1.05, q.y.div(tall))).add(t.mul(0.006));
      const stride = max(inside.negate().mul(0.55), t.mul(0.011).add(14).mul(float(i).div(steps).mul(1.3).add(1))).toVar();
      If(inside.greaterThan(0), () => {
        const thick = clamp(inside.div(soft), 0, 1),
          alpha = exp(thick.mul(stride).mul(-0.022)).oneMinus().toVar();
        // sunlight that is left after crossing the heads in front, and light from the open sky
        const shade = float(0).toVar();
        for (let k = 0; k < lightSteps; k++) {
          const reach = 38 * 2.3 ** k,
            w = depthAt(q.add(sun.mul(reach * 0.8)), k === 0, t).x;
          shade.addAssign(clamp(w.div(70), 0, 1).mul(reach));
        }
        const lit = exp(shade.mul(-0.0085))
          .mul(0.85)
          .add(exp(shade.mul(-0.0016)).mul(0.15));
        const crease = smoothstep(0.18, 0.72, s.y)
            .mul(0.55)
            .add(smoothstep(0.2, 0.8, s.z).mul(0.45)),
          high = smoothstep(0.0, 0.62, q.y.div(tall).add(s.z.sub(0.5).mul(0.16)));
        const open = crease
          .mul(0.75)
          .add(0.25)
          .mul(mix(float(0.16), 1, high))
          .mul(exp(inside.mul(-0.004)));
        const dust = mix(vec3(0.34, 0.185, 0.075), vec3(0.74, 0.5, 0.245), high.mul(0.55).add(crease.mul(0.45)));
        const glow = pow(max(dot(d, sun), 0), 6)
          .mul(1.4)
          .add(1);
        const light = sky.sunColor
          .mul(sunPower)
          .mul(lit)
          .mul(0.27)
          .mul(glow)
          .mul(mix(float(0.17), 1.12, high))
          .add(
            vec3(1.0, 0.8, 0.6)
              .mul(dot(sky.zenith.mul(0.6).add(sky.horizon.mul(0.6)), vec3(0.3, 0.5, 0.2)))
              .mul(sky.skyIntensity)
              .mul(open)
              .mul(0.62),
          );
        first.assign(first.lessThan(1).select(t, first));
        sum.addAssign(vec4(dust.mul(light).mul(alpha).mul(through), alpha.mul(through)));
        through.mulAssign(alpha.oneMinus());
      });
      t.addAssign(stride.mul(i.equal(0).select(jitter, jitter.mul(0.3).add(0.85))));
    });
    // where the steps ran out inside a hollow there is still dust behind it
    const end = from.y.add(d.y.mul(t)),
      rest = through
        .mul(smoothstep(tall.mul(0.95), tall.mul(0.6), end))
        .mul(t.lessThan(26000).select(1, 0))
        .mul(smoothstep(0.02, 0.1, d.z));
    first.assign(first.lessThan(1).select(t, first));
    sum.addAssign(vec4(vec3(0.075, 0.042, 0.019).mul(sunPower.mul(0.15).add(0.05)).mul(rest), rest));
    through.mulAssign(rest.oneMinus());
    // kilometres of bright air lie before a far wall
    const air = exp(first.mul(-0.00009)).oneMinus().mul(0.92),
      alpha = sum.a.clamp(0, 1),
      color = sum.rgb.div(max(alpha, 0.01));
    const pale = sky.horizon
      .mul(sky.skyIntensity)
      .mul(vec3(0.95, 0.8, 0.62))
      .add(sky.glow.mul(sky.glowPower).mul(0.05));
    const now = vec4(mix(mix(color, pale, air), front.air, front.near).mul(alpha), alpha).toVar();
    const was = u.before.mul(vec4(u.eye.add(dir.mul(9000)), 1)),
      old = was.xy.div(was.w).mul(vec2(0.5, -0.5)).add(0.5).toVar(),
      out = max(abs(old.x.sub(0.5)), abs(old.y.sub(0.5)));
    return mix(now, last.sample(old), u.keep.mul(out.lessThan(0.499).select(1, 0)));
  });

  const quad = new THREE.QuadMesh(new THREE.MeshBasicNodeMaterial({ blending: THREE.NoBlending, depthTest: false, depthWrite: false }));
  quad.material.fragmentNode = march();

  // where the picture is laid into the scene
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  // the picture may be a frame old, so every point of the sheet looks up its own direction in it
  const laid = u.laid.mul(vec4(u.now.add(positionWorld.sub(u.now).normalize().mul(9000)), 1)),
    seen = texture(pictures[0].texture, laid.xy.div(laid.w).mul(vec2(0.5, -0.5)).add(0.5).clamp(0.001, 0.999));
  material.colorNode = seen.rgb.div(max(seen.a, 0.001));
  material.opacityNode = seen.a.mul(front.shown);

  const size = new THREE.Vector2(),
    view = new THREE.Matrix4();
  let turn = 0,
    far = 1e9,
    skip = false;
  return {
    material,
    render() {
      const { renderer, camera } = ctx;
      u.now.value.copy(camera.position);
      skip = !skip && Math.abs(distance.value - far) < 60 && distance.value > CLOSE;
      if (skip) return;
      renderer.getDrawingBufferSize(size).multiplyScalar(scale).ceil();
      const target = pictures[turn],
        sized = target.width === size.x && target.height === size.y;
      if (!sized) target.setSize(size.x, size.y);
      last.value = pictures[1 - turn].texture;
      seen.value = target.texture;
      turn = 1 - turn;
      // a wall that comes on fast has changed since the last picture, and would smear
      const grown = Math.abs(distance.value - far) / Math.max(40, distance.value);
      u.keep.value = sized ? 0.88 * Math.max(0, 1 - grown * 60) : 0;
      far = distance.value;
      u.before.value.copy(view);
      camera.updateMatrixWorld();
      u.eye.value.copy(camera.position);
      u.unproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      u.frame.value = (u.frame.value + 1) % 64;
      sunPower.value = ctx.sky.values.sunIntensity;
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      u.laid.value.copy(view);
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      quad.render(renderer);
      renderer.setRenderTarget(before);
    },
  };
}

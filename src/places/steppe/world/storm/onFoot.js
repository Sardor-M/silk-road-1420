import * as THREE from 'three/webgpu';
import { Fn, abs, atan, mix, mx_noise_float, positionLocal, sin, smoothstep, time, uniform, uv, vec2, vec3 } from 'three/tsl';
import { LAYOUT } from '../../layout.js';
import { shelteredAt } from '../build/shelter.js';

const { windbreak } = LAYOUT;
/** The hand that holds the cloth over mouth and nose. */
const HOLD = { space: 'eye', at: [0.12, -0.15, 0.2], turn: [-30, -80, 0], fingers: 'pinch' };
/** Where the hand holds the cloth, in the cloth's own coordinates. */
const HAND = { x: 0.4, y: 0.95 };
/** Seconds between two strokes of the caravan's bell, so that nobody loses the others. */
const BELL = 2.7;
/** How much of the light in the dust reaches skin and sleeves from every side, where a clear sky shines from above alone. */
const SCATTER = 0.2;

/** What a visitor on foot does in the dust without being asked: cloth over the face, and the camel lies down with its back to the wind. */
export function createOnFoot(ctx, storm) {
  const cover = coverCloth(),
    { cloth, raised, flutter, light } = cover;
  let hand = false,
    kneeling = false,
    toll = 0,
    arms = null;

  function holdCloth(on) {
    const { hands } = ctx.explore.tools;
    if (on) hands.to('left', HOLD, 0.7);
    else if (hand) hands.rest();
    hand = on;
  }

  function camel(on) {
    const { companion } = ctx.explore;
    if (on && !kneeling && !companion.coming) {
      companion.lieDown();
      kneeling = true;
    } else if (!on && kneeling && storm.inside < 0.1) {
      companion.getUp();
      kneeling = false;
    }
  }

  function lightArms(dust) {
    arms ??= ctx.scene.getObjectByName('visitor')?.children.length ? findArms() : null;
    for (const { emissive } of arms ?? []) emissive.copy(ctx.scene.fog.color).multiplyScalar(SCATTER * dust);
  }
  function findArms() {
    const found = [];
    ctx.scene.getObjectByName('visitor').traverse((o) => {
      if (o.name === 'hands' || o.name === 'sleeves') found.push(o.material);
    });
    return found;
  }

  function ring(dt) {
    toll -= dt;
    if (storm.inside < 0.4 || toll > 0) return;
    toll = BELL * (0.92 + 0.16 * Math.random());
    const string = ctx.modules.camel?.caravan?.where(),
      at = string ? string.first : windbreak;
    ctx.events.emit('sound at', { name: 'smallbell', at: { x: at.x, y: 1.7, z: at.z }, level: 1.5, rate: 0.72 });
  }

  function update(dt) {
    ring(dt);
    const { explore, camera, player } = ctx;
    if (!explore?.companion || !player) return;
    const onFoot = !!player.onFoot,
      dust = storm.inside * (1 - shelteredAt(camera.position));
    lightArms(dust);
    camel(onFoot && storm.inside > 0.35);
    const needed = onFoot && dust > 0.3;
    if (explore.mode === 'foot') {
      if (needed !== hand || needed) holdCloth(needed);
    } else if (explore.mode === 'ride') hand = false;
    raised.value += ((needed ? 1 : 0) - raised.value) * Math.min(1, dt * 3.2);
    cloth.visible = raised.value > 0.02;
    if (!cloth.visible) return;
    flutter.value = 0.3 + ctx.sky.weather.wind;
    light.value.copy(ctx.scene.fog.color);
    camera.updateMatrixWorld();
    cloth.matrix.copy(camera.matrixWorld);
    cloth.matrixWorldNeedsUpdate = true;
  }
  return { object: cloth, update };
}

/** A strip of undyed cotton across mouth and nose, seen from the eyes: its upper edge stands low in the picture. */
function coverCloth() {
  const raised = uniform(0),
    flutter = uniform(0.5),
    light = uniform(new THREE.Color());
  const g = new THREE.PlaneGeometry(1, 1, 64, 14),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const across = p.getX(i) * 2,
      down = 0.5 - p.getY(i),
      a = across * 1.25;
    p.setXYZ(i, Math.sin(a) * 0.17, -0.066 - down * 0.14 - 0.012 * across * across, -0.045 - Math.cos(a) * (0.115 + 0.05 * down));
  }
  g.computeVertexNormals();
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }),
    q = positionLocal;
  m.positionNode = Fn(() => {
    const folds = sin(
        q.x
          .mul(70)
          .add(q.y.mul(26))
          .add(time.mul(flutter.mul(13))),
      ).mul(0.0016),
      gust = sin(q.x.mul(23).sub(time.mul(flutter.mul(7))))
        .mul(0.0042)
        .mul(flutter);
    return q.add(vec3(0, folds.add(gust).sub(raised.oneMinus().mul(0.13)), folds.mul(2)));
  })();
  // the folds gather where the hand holds the cloth
  const fromHand = vec2(uv().x.sub(HAND.x), uv().y.sub(HAND.y).mul(0.42)),
    angle = atan(fromHand.y, fromHand.x),
    gathered = smoothstep(0.42, 0.04, fromHand.length());
  const radial = sin(angle.mul(21).add(mx_noise_float(uv().mul(9)).mul(2.2))),
    hanging = mx_noise_float(vec3(uv().x.mul(38), uv().y.mul(5), 0)).mul(1.4);
  const fold = mix(hanging, radial, gathered).mul(0.5).add(0.5);
  const threads = sin(uv().x.mul(1500))
      .mul(sin(uv().y.mul(620)))
      .mul(0.09),
    slub = mx_noise_float(vec3(uv().x.mul(22), uv().y.mul(260), 3)).mul(0.1);
  const drop = uv().y.oneMinus(),
    hem = smoothstep(0.075, 0.055, drop)
      .mul(0.12)
      .add(smoothstep(0.014, 0.0, abs(drop.sub(0.066))).mul(0.12));
  const shade = mix(0.5, 1, smoothstep(0.1, 0.9, fold))
    .sub(hem)
    .add(threads)
    .add(slub);
  m.colorNode = mix(vec3(0.5, 0.41, 0.3), light.mul(1.35), 0.55).mul(shade);
  const cloth = new THREE.Mesh(g, m);
  cloth.matrixAutoUpdate = false;
  cloth.userData.moves = true;
  cloth.frustumCulled = false;
  cloth.visible = false;
  return { cloth, raised, flutter, light };
}

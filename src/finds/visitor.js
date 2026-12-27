import * as THREE from 'three/webgpu';

const FIRST = 40,
  EVERY = [70, 150],
  STAY = [9, 18],
  FLY = 2.6;
const TOO_DUSTY = 0.12; // no bird is out in a dust storm
const CROWN = 0.16; // from the head bone up to the wool between the ears
const between = ([a, b]) => a + Math.random() * (b - a);

/** Now and then a sparrow rides along on the camel's head. It leaves when the camel hurries. */
export function createVisitor(ctx, scene) {
  if (!scene) return { update() {} };
  const { group, parts } = scene;
  group.visible = false;
  let state = 'away',
    clock = FIRST,
    k = 0;
  const from = new THREE.Vector3(),
    head = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    away = new THREE.Vector3();

  /** Finds the top of the camel's head. False if there is no head near the rider, or a storm, and then no sparrow either. */
  function perch() {
    const camel = ctx.modules.camel,
      spot = camel?.perch || camel?.object?.getObjectByName('head');
    if (!spot || !ctx.player || ctx.sky.weather.dust > TOO_DUSTY) return false;
    spot.getWorldPosition(head);
    if (!camel.perch) head.y += CROWN;
    return head.distanceTo(ctx.player.position) < 5;
  }

  function wings(t, open) {
    const flap = open ? 0.9 * Math.sin(t * 58) : 0;
    parts['body-left'].visible = parts['body-right'].visible = open;
    parts['body-left'].rotation.z = flap;
    parts['body-right'].rotation.z = -flap;
  }

  return {
    update(dt, t) {
      if (ctx.paused) return;
      clock -= dt;
      if (state === 'away') {
        if (clock > 0 || !perch() || ctx.player.speed > 2.6) return;
        state = 'coming';
        k = 0;
        group.visible = true;
        from.set(head.x + 7, head.y + 5, head.z + 6);
      }
      if (!perch()) {
        group.visible = false;
        state = 'away';
        clock = FIRST;
        return;
      }
      const facing = ctx.player.heading;
      if (state === 'coming') {
        k = Math.min(1, k + dt / FLY);
        const e = 1 - (1 - k) ** 2;
        group.position.lerpVectors(from, head, e);
        group.position.y += Math.sin(k * Math.PI * 3) * 0.12 * (1 - k);
        group.rotation.set(0, Math.atan2(head.x - from.x, head.z - from.z), 0);
        wings(t, true);
        if (k === 1) {
          state = 'here';
          clock = between(STAY);
        }
      } else if (state === 'here') {
        group.position.copy(head);
        wings(t, false);
        const look = Math.floor(t * 1.3),
          spin = Math.sin(look * 12.9) * 1.1;
        const looks = facing + Math.sin(Math.floor(t / 3.7) * 7.3) * 0.9;
        group.quaternion.slerp(turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, looks), 1 - Math.exp(-dt * 10));
        parts['body-head'].rotation.y += (spin - parts['body-head'].rotation.y) * (1 - Math.exp(-dt * 22));
        if (clock <= 0 || ctx.player.speed > 3.2) {
          state = 'leaving';
          k = 0;
          from.copy(head);
          away.set(head.x - 9 * Math.cos(facing), head.y + 8, head.z + 9 * Math.sin(facing));
        }
      } else {
        k = Math.min(1, k + dt / FLY);
        group.position.lerpVectors(from, away, k * k);
        group.rotation.set(0, Math.atan2(away.x - from.x, away.z - from.z), 0);
        wings(t, true);
        if (k === 1) {
          state = 'away';
          clock = between(EVERY);
          group.visible = false;
        }
      }
    },
    /** For pictures and tests. */
    call() {
      clock = 0;
    },
  };
}

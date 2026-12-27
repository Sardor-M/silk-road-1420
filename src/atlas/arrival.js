import * as THREE from 'three/webgpu';
import { curve, filmOf } from '../carpet/film.js';
import { params } from '../core/params.js';
import { ARRIVALS, LANDED } from './arrivals.js';

const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const WARM_VIEWS = 6;

/**
 * Brings the camera from high above the place down to the rider's eyes. It runs after the rider's own camera has been set and
 * blends into it, so the last frame of the descent is the first frame of the ride.
 */
export function createArrival({ place, camera, scene, sky }) {
  const { haze, path } = ARRIVALS[place.id],
    rider = { at: new THREE.Vector3(), aim: new THREE.Vector3(), when: LANDED };
  const keys = [...path.map(([at, aim, when]) => ({ at: new THREE.Vector3(...at), aim: new THREE.Vector3(...aim), when })), rider];
  const eye = new THREE.Vector3(),
    look = new THREE.Vector3(),
    leaving = new THREE.Vector3(),
    coming = new THREE.Vector3();
  const top = keys[0].at.y;
  let time = 0,
    going = false,
    landed = false,
    warm = 0,
    finish = null,
    film = null;
  // on the tour nobody comes down this way, so the scene is prepared along the flight of the carpet instead
  if (params.tour) {
    filmOf(place.id)
      .then(({ way, look }) => {
        film = { way: curve(way), look: curve(look), seconds: way.at(-1)[0] };
      })
      .catch(() => {});
  }

  /** A smooth curve through the keys that comes to rest at both ends. */
  function follow(out, name, t) {
    const n = Math.min(
        keys.length - 2,
        keys.findLastIndex((key) => key.when <= t),
      ),
      a = keys[n],
      b = keys[n + 1],
      span = b.when - a.when;
    const slope = (target, i) => {
      const before = keys[i - 1],
        after = keys[i + 1];
      return before && after
        ? target.subVectors(after[name], before[name]).multiplyScalar(span / (after.when - before.when))
        : target.set(0, 0, 0);
    };
    const k = (t - a.when) / span,
      kk = k * k,
      kkk = kk * k;
    out
      .copy(a[name])
      .multiplyScalar(2 * kkk - 3 * kk + 1)
      .addScaledVector(b[name], 3 * kk - 2 * kkk);
    out.addScaledVector(slope(leaving, n), kkk - 2 * kk + k).addScaledVector(slope(coming, n + 1), kkk - kk);
  }

  function update(dt) {
    if (landed) return;
    if (going) time += dt;
    // while the scene is being prepared it is drawn from the whole way down, so that nothing has to be built during the descent
    else time = window.__ready ? 0 : (warm++ % WARM_VIEWS) * (LANDED / WARM_VIEWS);
    if (film && !going) {
      const t = (time / LANDED) * film.seconds;
      film.way(t, camera.position);
      camera.lookAt(film.look(t, look));
      return;
    }
    if (time >= LANDED) {
      landed = true;
      scene.fog.density = sky.values.fogDensity;
      finish();
      return;
    }
    rider.at.copy(camera.position);
    camera.getWorldDirection(rider.aim).multiplyScalar(40).add(rider.at);
    follow(eye, 'at', time);
    follow(look, 'aim', time);
    camera.position.copy(eye);
    camera.lookAt(look);
    const high = Math.min(1, Math.max(0, (eye.y - rider.at.y) / (top - rider.at.y))),
      usual = sky.values.fogDensity;
    scene.fog.density = usual + Math.max(0, haze - usual) * smooth(high ** 0.6);
  }
  return {
    update,
    /** Resolves when the visitor sees with the rider's eyes. */
    begin() {
      going = true;
      landed = false;
      time = 0;
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
    skip() {
      if (going) time = LANDED;
    },
    /** Leaves the camera to whoever carries the visitor from here. */
    end() {
      landed = true;
    },
  };
}

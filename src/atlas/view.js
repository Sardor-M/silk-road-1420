import * as THREE from 'three/webgpu';
import { RADIUS, toDegrees, toLocal } from './earth.js';

const RAD = Math.PI / 180,
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const FOV = 36,
  NEAREST = 55;
/** What fills the width of the screen, in kilometres: the road between the places, and all of Uzbekistan. */
const ROAD = { lon: 68.12, lat: 40.47, wide: 262, atLeast: 405 },
  COUNTRY = { lon: 64.7, lat: 41.15, wide: 1560, atLeast: 1660 };

/**
 * The eye over the map. It looks at a point on the ground from `distance` kilometres; `tilt` is the angle above the horizon and
 * `bearing` the compass direction it looks in, in degrees. The visitor's hand moves the wanted view and the eye follows softly.
 */
export function createView() {
  const camera = new THREE.PerspectiveCamera(FOV, 1.6, 1, 9000),
    size = { width: 1600, height: 900 };
  const now = { lon: 66.2, lat: 41.3, distance: 2150, tilt: 74, bearing: 0 },
    wanted = { ...now };
  const up = new THREE.Vector3(),
    east = new THREE.Vector3(),
    north = new THREE.Vector3(),
    ground = new THREE.Vector3(),
    centre = new THREE.Vector3(0, -RADIUS, 0),
    v = new THREE.Vector3();
  const pointers = new Map();
  let lifted = 0,
    lift = 0;
  let pinch = null,
    held = null,
    idle = 0,
    drift = 0,
    ownTilt = null,
    glide = null;

  const whole = ({ lon, lat, wide, atLeast }) => ({
    lon,
    lat,
    distance: Math.max(atLeast, wide / (2 * Math.tan((FOV * RAD) / 2) * camera.aspect)),
    bearing: 0,
  });
  const overview = () => whole(ROAD),
    country = () => whole(COUNTRY),
    farthest = () => country().distance * 1.12;
  /** From far away the map is seen from above, from near at a slant. */
  const naturalTilt = (distance) => mix(47, 76, smooth(260, 1900, distance));

  function place(state, groundKm = 0) {
    ground.fromArray(toLocal(state.lon, state.lat, groundKm));
    up.copy(ground).sub(centre).normalize();
    east.set(0, 0, -1).cross(up).normalize();
    north.copy(up).cross(east);
    const b = state.bearing * RAD,
      t = state.tilt * RAD;
    v.copy(north).multiplyScalar(Math.cos(b)).addScaledVector(east, Math.sin(b));
    camera.position
      .copy(ground)
      .addScaledVector(up, Math.sin(t) * state.distance)
      .addScaledVector(v, -Math.cos(t) * state.distance);
    camera.up.copy(up);
    if (state.tilt > 80) camera.up.lerp(v, smooth(80, 89, state.tilt)).normalize();
    camera.lookAt(ground);
    const high = camera.position.distanceTo(centre) - RADIUS;
    camera.near = Math.max(0.08, high * 0.16);
    camera.far = Math.sqrt(high * (high + 2 * RADIUS)) + 900;
    if (lift) camera.setViewOffset(size.width, size.height, 0, lift, size.width, size.height);
    else camera.clearViewOffset();
    camera.updateMatrixWorld();
  }

  /** The degrees under a point of the screen, or null in the sky. */
  function under(x, y) {
    v.set((x / size.width) * 2 - 1, 1 - (y / size.height) * 2, 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize();
    const from = up.copy(camera.position).sub(centre),
      b = from.dot(v),
      c = from.lengthSq() - RADIUS ** 2,
      d = b * b - c;
    if (d < 0) return null;
    from.copy(camera.position).addScaledVector(v, -b - Math.sqrt(d));
    return toDegrees(from.x, from.y, from.z);
  }

  const limit = () => {
    const most = farthest();
    wanted.distance = clamp(wanted.distance, NEAREST, most);
    // the farther away, the closer the eye stays to the middle of the country
    const room = smooth(most, 300, wanted.distance);
    wanted.lon = clamp(wanted.lon, mix(COUNTRY.lon - 0.5, 56, room), mix(COUNTRY.lon + 0.5, 74, room));
    wanted.lat = clamp(wanted.lat, mix(COUNTRY.lat - 0.3, 37, room), mix(COUNTRY.lat + 0.3, 45.5, room));
  };
  function zoom(factor, x = size.width / 2, y = size.height / 2) {
    const before = wanted.distance,
      spot = under(x, y);
    wanted.distance = clamp(before * factor, NEAREST, farthest());
    const k = 1 - wanted.distance / before;
    if (spot) {
      wanted.lon += (spot.lon - wanted.lon) * k;
      wanted.lat += (spot.lat - wanted.lat) * k;
    }
    limit();
    idle = 0;
  }

  /** Moves by itself to another view. Any touch takes over at once. */
  function glideTo(to, seconds) {
    glide = { from: { ...now }, to: { tilt: naturalTilt(to.distance), ...to }, seconds, time: 0 };
    ownTilt = null;
  }
  function letGo() {
    if (!glide) return;
    glide = null;
    Object.assign(wanted, now);
  }
  function gliding(dt) {
    const { from, to, seconds } = glide,
      k = smooth(0, 1, (glide.time += dt) / seconds),
      first = from.distance,
      last = to.distance;
    now.distance = first * (last / first) ** k;
    // the ground must not slide away under a falling eye
    const near = Math.abs(last - first) < 1 ? k : (now.distance - first) / (last - first);
    for (const key of ['lon', 'lat']) now[key] = mix(from[key], to[key], near);
    for (const key of ['tilt', 'bearing']) now[key] = mix(from[key], to[key], k);
    Object.assign(wanted, now);
    if (k === 1) glide = null;
  }

  const hand = {
    down({ id, x, y, turn }) {
      letGo();
      pointers.set(id, { x, y, turn });
      held = pointers.size === 1 && !turn ? under(x, y) : null;
      pinch = null;
      idle = 0;
    },
    move({ id, x, y }) {
      const p = pointers.get(id);
      if (!p) return;
      const dx = x - p.x,
        dy = y - p.y;
      p.x = x;
      p.y = y;
      idle = 0;
      if (pointers.size === 1) {
        if (p.turn) {
          wanted.bearing += dx * 0.22;
          ownTilt = clamp((ownTilt ?? naturalTilt(wanted.distance)) + dy * 0.12, 24, 86);
          return;
        }
        const spot = held && under(x, y);
        if (!spot) return;
        wanted.lon += held.lon - spot.lon;
        wanted.lat += held.lat - spot.lat;
        limit();
        now.lon = wanted.lon;
        now.lat = wanted.lat;
        place(now);
        return;
      }
      const [a, b] = [...pointers.values()],
        next = {
          gap: Math.hypot(a.x - b.x, a.y - b.y),
          angle: Math.atan2(b.y - a.y, b.x - a.x),
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
        };
      if (pinch) {
        zoom(clamp(pinch.gap / Math.max(20, next.gap), 0.5, 2), next.x, next.y);
        const turn = next.angle - pinch.angle;
        wanted.bearing -= Math.atan2(Math.sin(turn), Math.cos(turn)) / RAD;
        ownTilt = clamp((ownTilt ?? naturalTilt(wanted.distance)) + (next.y - pinch.y) * 0.1, 24, 86);
      }
      pinch = next;
    },
    up({ id }) {
      pointers.delete(id);
      pinch = null;
      held = null;
    },
    wheel({ delta, x, y }) {
      letGo();
      zoom(Math.exp(clamp(delta, -160, 160) * 0.0016), x, y);
    },
    nudge({ east: dx = 0, north: dy = 0, zoom: z = 1 }) {
      letGo();
      const step = wanted.distance / 900;
      wanted.lon += dx * step;
      wanted.lat += dy * step;
      zoom(z);
    },
  };

  /** Lets the eye follow the hand, or float a little when nobody touches it. */
  function follow(dt, calm) {
    idle += dt;
    if (glide) gliding(dt);
    wanted.tilt = ownTilt ?? naturalTilt(wanted.distance);
    drift = mix(drift, calm || pointers.size ? 0 : smooth(2, 7, idle), 1 - Math.exp(-dt * 0.8));
    const k = 1 - Math.exp(-dt * 5.5);
    for (const key of ['lon', 'lat', 'tilt', 'bearing']) now[key] += (wanted[key] - now[key]) * k;
    now.distance *= (wanted.distance / now.distance) ** k;
    place({
      ...now,
      bearing: now.bearing + Math.sin(idle * 0.11) * 3.2 * drift,
      tilt: now.tilt + Math.sin(idle * 0.083) * 1.3 * drift,
    });
  }

  /** Pushes the picture up by so many pixels, to make room for what covers its lower part. */
  function rise(dt) {
    lift = Math.abs(lifted - lift) < 0.3 ? lifted : mix(lift, lifted, 1 - Math.exp(-dt * 6));
  }
  function resize(width, height) {
    Object.assign(size, { width, height });
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  function project(point) {
    v.copy(point).project(camera);
    return { x: (v.x * 0.5 + 0.5) * size.width, y: (0.5 - v.y * 0.5) * size.height, front: v.z < 1 };
  }
  return {
    camera,
    size,
    now,
    wanted,
    hand,
    overview,
    country,
    glideTo,
    naturalTilt,
    place,
    follow,
    resize,
    project,
    rise,
    lift(pixels) {
      lifted = pixels;
    },
    reset() {
      ownTilt = null;
    },
    get gliding() {
      return !!glide;
    },
    get height() {
      return camera.position.distanceTo(centre) - RADIUS;
    },
  };
}

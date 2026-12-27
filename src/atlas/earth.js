/** Kilometres on a true sphere. The origin lies on the ground in the middle of the road; +X is east, +Y is up, -Z is north. */
export const RADIUS = 6371;
const MIDDLE = { lon: 68.1, lat: 40.55 },
  RAD = Math.PI / 180;
const sinMiddle = Math.sin(MIDDLE.lat * RAD),
  cosMiddle = Math.cos(MIDDLE.lat * RAD);

export function toLocal(lon, lat, height = 0, out = []) {
  const a = (lon - MIDDLE.lon) * RAD,
    b = lat * RAD,
    r = RADIUS + height;
  const across = Math.cos(b) * Math.sin(a),
    along = Math.cos(b) * Math.cos(a),
    up = Math.sin(b);
  out[0] = across * r;
  out[1] = (along * cosMiddle + up * sinMiddle) * r - RADIUS;
  out[2] = -(up * cosMiddle - along * sinMiddle) * r;
  return out;
}

export function toDegrees(x, y, z) {
  const ay = y + RADIUS,
    r = Math.hypot(x, ay, z),
    along = (ay * cosMiddle + z * sinMiddle) / r,
    up = (ay * sinMiddle - z * cosMiddle) / r;
  return { lon: MIDDLE.lon + Math.atan2(x / r, along) / RAD, lat: Math.asin(up) / RAD, height: r - RADIUS };
}

export const kmPerDegree = (lat) => ({ east: 111.32 * Math.cos(lat * RAD), north: 111.2 });

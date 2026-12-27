/**
 * Where the sky stood over the inn: 40 degrees north, about 17 August 1420 (Julian), half past eight by the sun.
 * The half moon stands in the south-west. No GPU work here: the bake tool uses it too.
 */
const DEG = Math.PI / 180;
const LATITUDE = 40,
  SIDEREAL_HOURS = 18.75,
  YEAR = 1420.6;
/** The moon eight days after the new moon of 9 August. */
export const MOON = { azimuth: 211, elevation: 21 };

const mul = (a, b) => a.map((row) => b[0].map((_, j) => row.reduce((sum, v, k) => sum + v * b[k][j], 0)));
const transpose = (m) => m[0].map((_, j) => m.map((row) => row[j]));
export const apply = (m, v) => m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
const rz = (a) => [
  [Math.cos(a), Math.sin(a), 0],
  [-Math.sin(a), Math.cos(a), 0],
  [0, 0, 1],
];
const ry = (a) => [
  [Math.cos(a), 0, -Math.sin(a)],
  [0, 1, 0],
  [Math.sin(a), 0, Math.cos(a)],
];

/** Precession from the year 2000 to 1420: the pole itself has moved by 3 degrees (IAU 1976 angles). */
const T = (YEAR - 2000) / 100,
  sec = DEG / 3600;
const zeta = (2306.2181 * T + 0.30188 * T ** 2 + 0.017998 * T ** 3) * sec,
  zed = (2306.2181 * T + 1.09468 * T ** 2 + 0.018203 * T ** 3) * sec,
  theta = (2004.3109 * T - 0.42665 * T ** 2 - 0.041833 * T ** 3) * sec;
const precession = mul(rz(-zed), mul(ry(theta), rz(-zeta)));

/** Equator of the day -> the scene: +X north, +Y up, +Z east. */
const L = SIDEREAL_HOURS * 15 * DEG,
  F = LATITUDE * DEG,
  cL = Math.cos(L),
  sL = Math.sin(L),
  cF = Math.cos(F),
  sF = Math.sin(F);
const horizon = [
  [-sF * cL, -sF * sL, cF],
  [cF * cL, cF * sL, sF],
  [-sL, cL, 0],
];

/** Catalogue position (year 2000) -> direction in the scene. */
export const STARS_TO_SCENE = mul(horizon, precession);
/** Year 2000 -> galactic axes: x to the centre of the Milky Way, z to its pole. */
const TO_GALAXY = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
];
export const SCENE_TO_GALAXY = mul(TO_GALAXY, transpose(STARS_TO_SCENE));

export const fromAngles = (lon, lat) => [
  Math.cos(lat * DEG) * Math.cos(lon * DEG),
  Math.cos(lat * DEG) * Math.sin(lon * DEG),
  Math.sin(lat * DEG),
];
/** Compass bearing and height of a scene direction, in degrees. */
export const bearing = ([x, y, z]) => ({ azimuth: (Math.atan2(z, x) / DEG + 360) % 360, height: Math.asin(y) / DEG });

/** The baked Milky Way covers this many degrees either side of the galactic plane. */
export const BAND = 45;

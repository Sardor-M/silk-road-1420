/**
 * The pieces of the Earth the map is made of, in degrees. Each one lies inside the one before it and is sharper.
 * Shared with tools/atlas, which cuts the pictures to exactly these edges.
 */
export const COUNTRY = { west: 54, east: 76, south: 34.5, north: 47.5 };
export const REGION = { west: 66.2, east: 70.1, south: 39.1, north: 41.9 };
export const FAR = { west: 22, east: 112, south: 12, north: 66 };

/**
 * Where each place lies today.
 * Tashkent: the old town at Chorsu. River: the ruins of Shahrukhiya on the right bank of the Syr Darya. Samarkand: the Registan.
 * Pass: the narrows of the Sanzar known as Tamerlane's Gate. The spots on the Hungry Steppe and of the inn are guesses
 * on the straight line between the crossing and Jizzakh.
 */
export const SPOTS = {
  tashkent: { lat: 41.3265, lon: 69.2355 },
  river: { lat: 40.7663, lon: 68.9014 },
  steppe: { lat: 40.5, lon: 68.45 },
  inn: { lat: 40.24, lon: 68.06 },
  pass: { lat: 40.0712, lon: 67.6929 },
  samarkand: { lat: 39.6547, lon: 66.9758 },
};

/** A square around a place, `km` wide. */
export function around({ lat, lon }, km) {
  const high = km / 2 / 111.2,
    wide = high / Math.cos((lat * Math.PI) / 180);
  return { west: lon - wide, east: lon + wide, south: lat - high, north: lat + high };
}
/** Width in kilometres of the two squares around every place. */
export const NEAR_KM = 44,
  CLOSE_KM = 11;

/** Untouched steppe north-east of the Chardara reservoir. The land of 1420 is woven from it wherever there are fields today. */
export const WILD = { lat: 41.27, lon: 68.42 };
export const WILD_KM = 24;
/** The same for the view from far above: eighty kilometres of the Kyzylkum desert. */
export const DESERT = { west: 66.88, east: 67.84, south: 41.13, north: 41.85 };

/**
 * The map of the gorge. Metres. +X north, +Y up, +Z east; heading 0 looks toward +Z, PI toward -Z.
 * The road runs west, but doubles back once: the gate itself faces the rising sun. The shape of the land
 * comes from tools/pass/plan.py, which holds the same road.
 *
 * What is guessed is listed in docs/ACCURACY.md. Samarkand is two days' ride off; here it stands 2.2 km from the last
 * rise and five degrees wide, so that a rider can read it.
 */
export const LAYOUT = {
  start: { x: -3.5, z: -35, heading: Math.PI },
  road: [
    [-3.5, -35],
    [-6, -55],
    [-13, -95],
    [-16, -135],
    [-26, -178],
    [-42, -212],
    [-54, -242],
    [-53, -266],
    [-42, -280],
    [-30, -276],
    [-23, -266],
    [-14, -252],
    [-5, -238],
    [8, -219],
    [24, -208],
    [42, -212],
    [53, -230],
    [54, -256],
    [46, -290],
    [34, -322],
    [22, -352],
    [8, -382],
    [0, -406],
    [-3, -426],
    [1, -441],
    // past the exit only the caravan goes on; the bend shows its leader beside the far city
    [9, -455],
    [17, -470],
    [21, -488],
  ],
  gate: { x: -14, z: -252 },
  basin: { x: 26, z: -234 },
  // the pool where the brook begins, and the lip of rock the water falls from
  spring: { x: 68.5, z: -239.4, level: 6.09, lip: { x: 69.5, y: 7.1, z: -240 } },
  cairn: { x: 58.6, z: -245.4 },
  sheep: { x: 33, z: -229 },
  // on the last stretch: a pair in the sun on the pale block to the left, an old male on the skyline to the right; y is the top of the rock
  ibex: [
    { kind: 'ibex', x: -1.1, y: 18.72, z: -365.9, heading: 2.2, scale: 1.25 },
    { kind: 'doe', x: -1.0, y: 18.98, z: -363.8, heading: -0.7, scale: 1.1 },
    { kind: 'ibex', x: 30.0, y: 25.0, z: -378.0, heading: -1.5, scale: 1.25 },
  ],
  exit: { x: 0, z: -436, r: 9 },
  playable: { minX: -84, maxX: 84, minZ: -450, maxZ: -14 },
};

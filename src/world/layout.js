/**
 * The shared map. Every module places things from here, never from its own numbers.
 *
 * Units are metres. +X is north, +Y is up, +Z is east.
 * The madrasa's facade looks east (+Z) and stands on the line z = 0.
 */
export const LAYOUT = {
  madrasa: {
    width: 56,
    depth: 81, // whole footprint: x -28..28, z -81..0
    portal: { width: 31, height: 33, depth: 9 },
    arch: { width: 16, springY: 17, apexY: 26, depth: 7.5 },
    plinthHeight: 1.6,
    wingHeight: 13.2,
    minaret: { x: 28, z: -1.5, height: 33, baseRadius: 2.5, topRadius: 1.75 },
    courtyard: { width: 30, depth: 32, centerZ: -41 },
  },
  // Open sandy square in front of the madrasa. "Registan" means "sandy place".
  square: { minX: -68, maxX: 68, minZ: 0, maxZ: 104 },
  // Sufi lodge facing the madrasa. Not finished in 1420, so it stands in scaffolding.
  khanaqah: { x: 8, z: 128, width: 52, depth: 44, height: 24 },
  // Caravanserai on the north side, where Tilya-Kori stands today.
  caravanserai: { x: 96, z: 52, width: 52, depth: 70, height: 9 },
  // Covered bazaar street: the ride starts at its east end and opens onto the square.
  street: { x: -42, width: 8, startZ: 236, endZ: 104 },
  start: { x: -42, z: 226, heading: Math.PI }, // heading 0 looks toward +Z, PI toward -Z
  // Along the street and across the square to the portal. The carpet comes down here if there is no room below it.
  road: [
    [-42, 226],
    [-42, 104],
    [-32, 84],
    [0, 56],
    [0, 14],
  ],
  // Real neighbours on the skyline (rough distance and direction from the square)
  skyline: {
    bibiKhanym: { x: 620, z: 640 },
    gurEmir: { x: -560, z: -760 },
    citadel: { x: 160, z: -980 },
    mountains: { x: -1, z: 0, distance: 6500 }, // Zeravshan range, to the south
  },
  playable: { minX: -72, maxX: 72, minZ: -2, maxZ: 240 },
};

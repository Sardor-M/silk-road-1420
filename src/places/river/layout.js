/** A line beside another one, `off` metres to its right. */
const beside = (line, off) =>
  line.map(([x, z], i) => {
    const [ax, az] = line[Math.max(0, i - 1)],
      [bx, bz] = line[Math.min(line.length - 1, i + 1)],
      l = Math.hypot(bx - ax, bz - az);
    return [x - ((bz - az) / l) * off, z + ((bx - ax) / l) * off];
  });

/**
 * The map of this place. Every module places things from here.
 * Metres. +X north, +Y up, +Z east. Heading 0 looks toward +Z, PI toward -Z, -PI/2 toward -X.
 *
 * The river comes from the sunrise (east-south-east) and runs away to the west-north-west. The road goes west
 * through the reeds, turns back toward the sun over the shallows, and crosses to the south bank (-X).
 */
export const LAYOUT = {
  start: { x: 0, z: 0, heading: Math.PI - 0.35 },
  road: [
    [0, 0],
    [14, -38],
    [26, -78],
    [28, -112],
    [14, -142],
    [-10, -156], // through the reeds
    // over the shallows and between the huts of the landing
    [-36, -146],
    [-62, -122],
    [-88, -100],
    [-112, -93],
    [-136, -91.5],
    [-157, -85.5],
    [-173, -80],
    [-246, -80],
    [-266, -84],
    [-292, -104],
    [-310, -138],
    [-314, -166], // by ferry, then the far bank
  ],
  exit: { x: -314, z: -166, r: 8 }, // riding in here moves on to the next place
  ferry: { z: -80, north: -180.5, south: -237.5, length: 11, width: 5.2, deck: 0.42, ramp: 2.4 },
  /** A gravel bar right across the river, upstream of the ferry and never deeper than a camel's knee. */
  ford: { z: -63, half: 6 },
  /** The caravan leaves the road at the second side channel, takes the ford and comes back to the road on the far bank. */
  caravan: [
    // on the right-hand side of the track, so that a rider in a hurry can pass
    ...beside(
      [
        [0, 0],
        [14, -38],
        [26, -78],
        [28, -112],
        [14, -142],
        [-10, -156],
        [-36, -146],
        [-62, -122],
      ],
      1.9,
    ),
    [-84, -100],
    [-108, -80],
    [-138, -66],
    [-168, -62],
    [-210, -64],
    [-248, -63],
    [-271, -70],
    [-290, -94],
    [-309, -134],
    [-314, -166],
    [-311, -215],
  ],
  landing: { x: -138, z: -91 },
  /** Where people of the far bank fish and wait for a boat. */
  farLanding: { x: -238, z: -134 },
  playable: { minX: -345, maxX: 57, minZ: -245, maxZ: 13 },
};

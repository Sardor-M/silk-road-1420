import { LAYOUT } from '../layout.js';
import { clamp01, fbm, lerp, noise2, smoothstep } from '../../../world/landscape/noise.js';

/**
 * The large shapes of the plain, as they are seen from the air: salt pans, the dry beds that once fed them, belts of
 * saxaul, and the paths of the animals, which all lead to the water. Near the road they leave the land as it was.
 */
const { salt, cistern, camp, kurgans } = LAYOUT;

/** Salt pans: x, z, half length, half width, turn. The first is the one that the road crosses. */
const PANS = [
  [salt.x, salt.z, salt.rx, salt.rz, 0],
  [-128, -566, 74, 36, 0.7],
  [186, -604, 88, 30, -0.45],
  [-196, -34, 58, 27, 0.35],
  [-760, -820, 330, 120, 0.4],
  [720, -300, 250, 90, -0.6],
  [-680, 260, 210, 100, 0.9],
  [380, -1360, 420, 130, 0.2],
  [-420, -1560, 260, 150, -0.5],
  [1300, -1100, 380, 170, 0.7],
];
/** Beds where water runs for some days in spring: metres wide at the end, then points from the head to the mouth. */
const BEDS = [
  [5.5, [-420, 60], [-330, -8], [-262, -52], [-226, -112], [-160, -120], [-132, -162], [-96, -186]],
  [3, [-330, -190], [-276, -152], [-226, -112]],
  [2.6, [-250, 40], [-236, -14], [-262, -52]],
  [6, [470, -520], [372, -452], [300, -404], [246, -352], [186, -340], [142, -298], [104, -276]],
  [3, [330, -250], [276, -300], [246, -352]],
  [6.5, [-120, -545], [-196, -600], [-300, -622], [-392, -700], [-540, -716], [-690, -800]],
  [3.4, [-250, -470], [-286, -548], [-300, -622]],
  [5, [230, -596], [330, -640], [420, -700], [560, -690], [760, -790], [980, -930]],
  [3.4, [400, -860], [392, -780], [420, -700]],
  [7, [900, 60], [820, -60], [770, -190], [730, -270]],
];
/** Paths trodden by flocks and wild animals. */
const PATHS = [
  [
    [8, -344],
    [-34, -352],
    [-88, -338],
    [-150, -356],
    [-232, -330],
    [-330, -352],
    [-520, -300],
  ],
  [
    [-34, -352],
    [-70, -402],
    [-118, -432],
    [-170, -500],
    [-260, -560],
  ],
  [
    [34, -338],
    [66, -322],
    [112, -330],
    [176, -300],
    [262, -312],
    [420, -260],
  ],
  [
    [66, -322],
    [92, -262],
    [120, -196],
    [176, -142],
    [206, -104],
  ],
  [
    [36, -356],
    [74, -384],
    [128, -392],
    [190, -452],
    [290, -500],
    [450, -610],
  ],
  [
    [44, -92],
    [84, -128],
    [120, -196],
  ],
  [
    [26, -88],
    [-20, -112],
    [-70, -108],
    [-140, -84],
    [-240, -96],
  ],
];
/** Belts of saxaul: metres wide, then points along the middle. */
const BELTS = [
  [30, [-300, -470], [-210, -440], [-150, -470], [-60, -520], [-40, -600], [-90, -700]],
  [26, [300, -150], [222, -196], [160, -238], [150, -290]],
  [34, [110, -470], [190, -520], [290, -560], [440, -540]],
  [24, [-300, 20], [-190, 10], [-110, -40], [-84, -78]],
  [70, [-1400, -300], [-900, -420], [-560, -500], [-300, -470]],
  [80, [440, -540], [800, -520], [1100, -700], [1700, -620]],
  [60, [-900, -1300], [-300, -1120], [200, -1050], [900, -1180]],
];

/** A line through some points, bent as water and animals bend it; answers how far away it is and how far along. */
function line(points, wander, seed) {
  const list = [];
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1],
      [bx, bz] = points[i],
      long = Math.hypot(bx - ax, bz - az),
      steps = Math.max(2, Math.round(long / 14));
    for (let k = i > 1 ? 1 : 0; k <= steps; k++) {
      const t = k / steps,
        off = Math.sin(Math.PI * t) * wander * noise2((ax + (bx - ax) * t) / 27, (az + (bz - az) * t) / 27, seed);
      list.push([ax + (bx - ax) * t - ((bz - az) / long) * off, az + (bz - az) * t + ((bx - ax) / long) * off]);
    }
  }
  const xs = list.map((p) => p[0]),
    zs = list.map((p) => p[1]),
    box = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  return (x, z, reach) => {
    if (x < box[0] - reach || x > box[1] + reach || z < box[2] - reach || z > box[3] + reach) return null;
    let best = reach * reach,
      at = -1;
    for (let i = 1; i < list.length; i++) {
      const [ax, az] = list[i - 1],
        dx = list[i][0] - ax,
        dz = list[i][1] - az,
        t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
        d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2;
      if (d < best) {
        best = d;
        at = (i - 1 + t) / (list.length - 1);
      }
    }
    return at < 0 ? null : { away: Math.sqrt(best), at };
  };
}
const beds = BEDS.map(([wide, ...points], i) => ({ wide, find: line(points, 26, 20 + i) })),
  paths = PATHS.map((points, i) => line(points, 13, 50 + i)),
  belts = BELTS.map(([wide, ...points], i) => ({ wide, find: line(points, 30, 80 + i) }));

/** 0 beside the road, the camp and the well, where the visitor walks, 1 out on the plain. */
function openLand(x, z) {
  const near = Math.min(Math.abs(x - 6) - 26, Math.hypot(x - camp.x, z - camp.z) - 24, Math.hypot(x - cistern.x, z - cistern.z) - 30);
  return smoothstep(0, 46, near);
}

/** 1 on the salt, 0 on the grass, with bays, tongues and islands. */
export function saltAt(x, z) {
  const free = openLand(x, z),
    edge = 0.22 * fbm(x / 46, z / 46, 4, 61),
    bays = free * (0.62 * fbm(x / 118, z / 118, 3, 15) - 0.06);
  let most = 0;
  for (const [px, pz, rx, rz, turn] of PANS) {
    const dx = x - px,
      dz = z - pz,
      c = Math.cos(turn),
      s = Math.sin(turn),
      d = Math.hypot((dx * c + dz * s) / rx, (dz * c - dx * s) / rz);
    if (d < 1.9) most = Math.max(most, smoothstep(1.02, 0.86, d + edge + bays));
  }
  return most;
}

/** 0..1 for the dry bed itself, and for its banks, where the ground stays moist and more grows. */
export function bedAt(x, z) {
  let bed = 0,
    bank = 0;
  const free = openLand(x, z);
  if (free > 0)
    for (const { wide, find } of beds) {
      const found = find(x, z, 60);
      if (!found) continue;
      const w = wide * lerp(0.45, 1, found.at) * (1 + 0.5 * noise2(x / 17, z / 17, 31));
      bed = Math.max(bed, smoothstep(w * 1.25 + 1.5, w * 0.55, found.away));
      bank = Math.max(bank, smoothstep(w * 3.2 + 9, w + 2, found.away));
    }
  return { bed: bed * free, bank: bank * free * (1 - bed) };
}

/** 0..1 where flocks have trodden the ground bare. */
export function pathAt(x, z) {
  let most = 0;
  for (const find of paths) {
    const found = find(x, z, 6);
    if (found) most = Math.max(most, smoothstep(3.6, 0.6, found.away));
  }
  return most;
}

/** 0..1 where saxaul stands thick. */
export function beltAt(x, z) {
  let most = 0;
  for (const { wide, find } of belts) {
    const found = find(x, z, wide * 1.6);
    if (!found) continue;
    const ragged = fbm(x / 34, z / 34, 3, 44);
    most = Math.max(
      most,
      smoothstep(1, 0.45, found.away / wide + 0.75 * ragged) * smoothstep(-0.45, 0.1, fbm(x / 13, z / 13, 2, 45) + 0.2),
    );
  }
  return most * openLand(x, z);
}

/** Low swells of the plain, and what the beds have cut into them, in metres. */
export function reliefAt(x, z) {
  const free = openLand(x, z);
  if (free === 0) return 0;
  const long = fbm((x * 0.86 + z * 0.5) / 150, (z * 0.86 - x * 0.5) / 82, 2, 91),
    { bed, bank } = bedAt(x, z);
  let ring = 0;
  for (const k of kurgans) {
    // the earth of a mound was dug from a ditch round its foot
    const d = Math.hypot(x - k.x, z - k.z) / k.r;
    ring = Math.max(ring, smoothstep(0.92, 1.06, d) * smoothstep(1.34, 1.16, d));
  }
  return free * (7 * long) - 1.1 * bed - 0.35 * bank - 0.7 * ring;
}

/** The moist ditch round a burial mound, 0..1. */
export function ditchAt(x, z) {
  let most = 0;
  for (const k of kurgans) {
    const d = Math.hypot(x - k.x, z - k.z) / k.r;
    most = Math.max(most, smoothstep(0.9, 1.06, d) * smoothstep(1.4, 1.16, d));
  }
  return most;
}

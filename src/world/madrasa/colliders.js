import { STEPS as S, WING, MINARET, BODY, SQUARE_LANTERNS, ARCH, PASSAGE, PORTAL, COURT as C, CELL, SIDE_ROOM as ROOM } from './plan.js';

const box = (x0, z0, x1, z1) => ({ type: 'box', x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.abs(x1 - x0), d: Math.abs(z1 - z0) });
const POOL = 3.9;

/** Solid shapes seen from above. The square stays free up to the lowest step; only people climb the stair and go in. */
export function createColliders() {
  const end = S.front + S.tread * S.count + 0.2;
  const list = [box(-S.half - 1.7, -3, S.half + 1.7, end), box(-15.7, -40, 15.7, 0.5), box(-28, BODY.back, 28, WING.z + 0.4)].map(
    (shape) => ({ ...shape, stops: 'camel' }),
  );
  for (const s of [-1, 1]) {
    list.push({ type: 'circle', x: s * MINARET.x, z: MINARET.z, r: 3.1 }, { type: 'circle', x: s * MINARET.x, z: MINARET.rearZ, r: 3.1 });
    list.push(box(s * 19.45 - 1, WING.z, s * 19.45 + 1, WING.z + 1.4));
    for (const [x, z] of SQUARE_LANTERNS) list.push({ type: 'circle', x: s * x, z, r: 0.45 });
  }
  return [...list, ...rooms().map((shape) => ({ ...shape, stops: 'foot' }))];
}

/** The north wall between the side hall and the entrance, with the open cell in it. */
function besideCell(from, to) {
  const { z, half, porch, wall, deep } = CELL,
    door = 0.56,
    in0 = C.halfX + porch,
    in1 = in0 + wall,
    end = in1 + deep,
    wide = 1.28;
  return [
    box(C.halfX, from, in0, z - wide),
    box(C.halfX, z + wide, in0, C.front),
    box(in0, from, in1, z - door),
    box(in0, z + door, in1, C.front),
    box(in1, from, to, z - half),
    box(in1, z + half, to, C.front),
    box(end, z - half, to, z + half),
  ];
}

/** The walls inside: the great arch, the passage behind it, and the court with its four halls. */
function rooms() {
  const { half, depth } = C.iwan,
    middle = [C.z - half, C.z + half],
    outside = BODY.half;
  const walls = [
    // the hall opposite the entrance
    box(-half - 1, C.back - depth - 1, half + 1, C.back - depth),
    { type: 'circle', x: 0, z: C.z, r: POOL },
  ];
  for (const s of [-1, 1]) {
    walls.push(
      box(s * S.half, -1, s * (S.half + 1.7), S.front + S.tread * S.count),
      box(s * ARCH.half, -ARCH.depth, s * PORTAL.half, 0.5),
      box(s * PORTAL.half, C.front, s * outside, WING.z + 0.4),
      box(s * PASSAGE.half, PASSAGE.to, s * (ROOM.x - ROOM.half), PASSAGE.from),
      box(s * (ROOM.x - ROOM.half), PASSAGE.to, s * (ROOM.x + ROOM.half), PASSAGE.from - ROOM.deep + 0.1),
      box(s * (ROOM.x + ROOM.half), PASSAGE.to, s * PORTAL.half, PASSAGE.from),
      box(s * half, C.front, s * outside, PASSAGE.to),
      box(s * half, C.back - depth - 1, s * outside, C.back),
      box(s * C.halfX, C.back, s * outside, middle[0]),
      box(s * (C.halfX + depth), middle[0], s * outside, middle[1]),
    );
  }
  walls.push(box(-C.halfX, middle[1], -outside, C.front), ...besideCell(middle[1], outside));
  return walls;
}

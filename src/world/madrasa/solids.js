import * as THREE from 'three/webgpu';
import { ARCH, BODY, COURT as C, DOMES, PORTAL } from './plan.js';

/**
 * Plain blocks buried inside the walls. They are never seen; they make the building
 * solid to the sun, so that no light slips between the thin skins of brick.
 */
export function createSolids() {
  const parts = [],
    roof = BODY.roof - 0.25,
    w = BODY.half - 0.4,
    deep = C.iwan.depth + 1.5,
    side = C.iwan.half + 0.7;
  const box = (x0, y0, z0, x1, y1, z1) =>
    parts.push(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  const top = PORTAL.top - 0.3,
    p = PORTAL.half - 0.5,
    back = -PORTAL.depth + 1.0;
  for (const s of [-1, 1]) {
    const span = (a, c) => [Math.min(s * a, s * c), Math.max(s * a, s * c)];
    let [a, c] = span(ARCH.half + 0.3, p);
    box(a, -1, back, c, top, -1.2);
    [a, c] = span(PORTAL.half - 1, w);
    box(a, -1, C.front + 2, c, roof, -3.6); // behind each wing
    [a, c] = span(3, PORTAL.half);
    box(a, -1, C.front + 2, c, roof, -ARCH.depth - 2.8); // beside the passage
    [a, c] = span(C.halfX + 2, w);
    box(a, -1, C.back - 6, c, roof, C.z - side);
    box(a, -1, C.z + side, c, roof, C.front + 6);
    [a, c] = span(C.halfX + deep, w);
    box(a, -1, C.z - side, c, roof, C.z + side);
    [a, c] = span(side, w);
    box(a, -1, BODY.back + 0.4, c, roof, C.back - 2);
  }
  box(-p, ARCH.apex + 0.5, back, p, top, -0.8);
  box(-p, ARCH.spring + 0.5, back, p, top, back + 0.45);
  box(-side, 9.2, C.front + deep, side, roof, -ARCH.depth - 1.5); // over the passage
  box(-side, -1, BODY.back + 0.4, side, roof, C.back - deep);
  for (const { x, z } of DOMES) parts.push(new THREE.CylinderGeometry(4.1, 4.1, 6, 20).translate(x, 15, z));

  return joinShapes(parts);
}

/** Many shapes in one, positions only. */
export function joinShapes(shapes) {
  const pos = [],
    index = [];
  for (const g of shapes) {
    const at = pos.length / 3;
    for (const v of g.attributes.position.array) pos.push(v);
    for (const i of g.index.array) index.push(at + i);
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(new THREE.Uint32BufferAttribute(index, 1));
  return g;
}

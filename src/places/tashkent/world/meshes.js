import * as THREE from 'three/webgpu';

/** Small goods are drawn in full up to the first distance, simplified up to the second, then not at all. */
const GOODS_RANGE = [
  [2, 22],
  [3, 27],
  [4, 33],
];
/** Buildings are drawn in full up to this distance. */
const NEAR = [3, 3, 6];
/** Things on the roofs are drawn up to this distance; from farther off they are specks. */
const ROOFS_END = 75;
/** The first frames draw everything once, so that nothing has to be sent to the graphics card in the middle of the ride. */
const WARM = 3;

/** Heights of the eye from which one looks over the walls, and over the houses. */
const OVER_WALLS = 4,
  OVER_TOWN = 5.5;
/** From the air small goods are seen from farther away: metres more for each metre of height, and at most. */
const LIFT = { rate: 6, most: 60 };

/** Whether other buildings hide this part of the town from somebody at `eye`. */
function hidden(name, eye) {
  if (eye.y > OVER_TOWN) return false;
  const [zone, part] = name.split('-');
  if (zone === 'filler') return part.startsWith('wall');
  if (zone === 'tops') return true;
  if (zone === 'road') return eye.x > 62;
  if (zone === 'lane') return eye.x < 44;
  if (zone === 'market' || zone === 'roof') return eye.y < OVER_WALLS && eye.x < -8 && part < 3;
  return false;
}

/** Turns what was built into meshes. `site` is the town in full, `far` the same town with fewer corners. */
export function createMeshes({ site, far, materials, detail }) {
  const object = new THREE.Group(),
    parts = [],
    box = new THREE.Box3(),
    [goodsNear, goodsEnd] = GOODS_RANGE[detail];
  function mesh(batch, material, cast = true) {
    if (!batch?.v) return null;
    const m = new THREE.Mesh(batch.geometry(), material);
    m.castShadow = cast;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    object.add(m);
    return m;
  }
  /** fine within `near`, plain up to `end`. */
  function add({ name = '', near = 0, end = Infinity, fine = null, plain = null }) {
    if (!fine && !plain) return;
    for (const m of [fine, plain]) if (m) m.name = name;
    parts.push({ name, near, end, fine, plain });
  }

  for (const { name, solid, cloth } of site.chunks.values()) {
    if (name.startsWith('straw')) {
      add({ fine: mesh(solid, materials.solid, false), near: 30, end: 30 });
      continue;
    }
    add({
      name,
      fine: mesh(solid, materials.solid),
      plain: mesh(far.chunks.get(name)?.solid, materials.solid),
      near: NEAR[detail],
    });
    add({ name, fine: mesh(cloth, materials.cloth), near: Infinity });
  }
  for (const { name, solid } of far.chunks.values()) {
    if (site.chunks.has(name)) continue;
    const onRoofs = name.startsWith('tops');
    add({ name, plain: mesh(solid, materials.solid), end: onRoofs ? ROOFS_END : Infinity });
  }
  for (const [key, batch] of site.goods) {
    const end = key[0] === 's' ? goodsEnd + 18 : goodsEnd;
    add({
      fine: mesh(batch, materials.solid, detail > 0),
      plain: mesh(far.goods.get(key), materials.solid, false),
      near: goodsNear,
      end,
    });
  }

  let frame = 0;
  function warmUp() {
    const first = frame++ < WARM;
    object.traverse((m) => {
      if (!m.isMesh) return;
      m.visible = true;
      m.frustumCulled = !first;
    });
    return first;
  }
  function update(eye) {
    if (frame <= WARM && warmUp()) return;
    const more = Math.min(LIFT.most, Math.max(0, eye.y - OVER_WALLS) * LIFT.rate);
    for (const { name, fine, plain, near, end } of parts) {
      const d = hidden(name, eye) ? Infinity : box.copy((fine ?? plain).geometry.boundingBox).distanceToPoint(eye);
      if (fine) fine.visible = d < near;
      if (plain) plain.visible = d >= near && d < end + more;
    }
  }
  return { object, update };
}

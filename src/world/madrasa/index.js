import * as THREE from 'three/webgpu';
import { Builder } from './kit/builder.js';
import { useTiles } from './kit/tiles.js';
import { createMaterials } from './materials.js';
import { createSolids, joinShapes } from './solids.js';
import { createColliders } from './colliders.js';
import { placeLights } from './lights/index.js';
import { isFitting, joinFittings } from './lights/fittings.js';
import { BODY, FLOOR, MINARET, PASSAGE, STAIR, WING } from './plan.js';
import { buildPortal } from './parts/portal.js';
import { buildIwan } from './parts/iwan.js';
import { buildWings } from './parts/wings.js';
import { buildMinaret } from './parts/minarets.js';
import { buildDomes } from './parts/domes.js';
import { buildFlank, buildRoofs } from './parts/outside.js';
import { buildCourtyard } from './parts/courtyard.js';
import { buildPassage, buildSteps } from './parts/passage.js';
import { buildCell } from './parts/cell.js';
import { buildParapet, buildStair, buildStairHead } from './parts/stair.js';

/** How much sky a spot in the open can see: less near the foot of tall walls. */
const outside = (x, y) => 0.8 + 0.2 * Math.min(1, y / 9);
const court = (x, y) => 0.62 + 0.38 * Math.min(1, Math.max(0, (y - FLOOR) / 11));

/** The Ulugh Beg Madrasa as it stood in 1420, newly finished. */
export async function create(ctx) {
  useTiles(ctx.modules.tiles);
  const kit = createMaterials(ctx.modules, ctx.sky);
  const root = new THREE.Group();
  root.name = 'madrasa';

  const zones = {
    front: new Builder('front', outside),
    north: new Builder('north', outside),
    south: new Builder('south', outside),
    upper: new Builder('upper'),
    court: new Builder('court', court),
    cell: new Builder('cell', () => 0.5),
    stair: new Builder('stair', () => 0.14),
  };
  buildPortal(zones.front);
  buildIwan(zones.front);
  buildWings(zones.front);
  buildPassage(zones.front);
  buildSteps(zones.front);
  for (const s of [-1, 1]) buildMinaret(zones.front, s * MINARET.x, MINARET.z);
  buildFlank(zones.north, 1);
  buildFlank(zones.south, -1);
  buildRoofs(zones.upper);
  buildDomes(zones.upper);
  buildParapet(zones.upper);
  buildStairHead(zones.upper);
  buildCell(zones.cell);
  buildStair(zones.stair);
  for (const s of [-1, 1]) buildMinaret(zones.upper, s * MINARET.x, MINARET.rearZ, { fine: false });
  const ledges = buildCourtyard(zones.court);
  const lights = placeLights(zones.front, zones.court, ledges, ctx.lamps, kit.lampLevel);

  const groups = {};
  for (const [name, builder] of Object.entries(zones)) {
    const group = (groups[name] = new THREE.Group());
    group.name = `madrasa-${name}`;
    const add = (geometry, material) => {
      const mesh = new THREE.Mesh(geometry, kit.material(material));
      mesh.name = `${name}:${material}`;
      mesh.receiveShadow = true;
      if (mesh.material.transparent) mesh.renderOrder = 4;
      group.add(mesh);
    };
    for (const [material, sheet] of builder.sheets) if (sheet.index.length && !isFitting(material)) add(sheet.geometry(), material);
    const fittings = joinFittings(builder);
    if (fittings) add(fittings, 'fittings');
    root.add(group);
  }
  // one unseen mesh casts the shadow of the whole building, whichever parts are being drawn
  const casters = Object.values(zones)
    .filter((zone) => zone !== zones.stair && zone !== zones.cell)
    .map((z) => z.shadowGeometry(['glow', 'lattice', 'water', 'glass']));
  const caster = new THREE.Mesh(joinShapes([...casters, createSolids()]), kit.shadowOnly);
  caster.name = 'madrasa-shadow';
  caster.castShadow = true;
  root.add(caster, lights);
  root.traverse((o) => {
    o.matrixAutoUpdate = false;
  });

  /** The courtyard shows only from above, from inside, or along the line of the passage. */
  function courtyardInSight({ x, y, z }) {
    if (y > WING.top - 2) return true;
    if (z < WING.z) return true;
    const near = z - PASSAGE.from,
      far = z - PASSAGE.to;
    return Math.abs(x) < PASSAGE.half + 1.5 + (2 * PASSAGE.half * near) / (far - near);
  }

  return {
    object: root,
    colliders: createColliders(),
    update() {
      kit.lampLevel.value = ctx.sky.values.lamps;
      const { x, y, z } = ctx.camera.position;
      groups.north.visible = y > WING.top || x > BODY.half; // each long wall shows only from its own side
      groups.south.visible = y > WING.top || x < -BODY.half;
      groups.court.visible = courtyardInSight(ctx.camera.position);
      groups.cell.visible = groups.court.visible && z < 0;
      groups.stair.visible = Math.hypot(x - STAIR.x, z - STAIR.z) < STAIR.radius + 1.2;
    },
  };
}

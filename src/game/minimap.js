import { h } from '../ui/dom.js';
import { STAR } from '../ui/girih.js';

const CELL = 2; // metres in one point of the ground picture
const SCALE = 3; // points of the plan in one cell
const SLICE = 5; // milliseconds of drawing the ground at a time
const REACH = { slow: 46, fast: 78, sky: 120 }; // metres from the middle to the rim
const COLOURS = {
  land: [23, 52, 110],
  low: [14, 34, 80],
  high: [58, 96, 164],
  water: [58, 160, 178],
  wall: '#7c9fd6',
  road: '#dcb27a',
  gold: '#f2b84a',
  glaze: '#52e0dc',
  guard: '#ff6a4d',
  white: '#eef2ec',
  rose: '#ff5a4a',
};
const reach = Math.max(...STAR.map(([x, y]) => Math.hypot(x, y)));

/** The plan of a place, drawn once from its ground, its walls and its road. */
function createPlan(ctx) {
  const { minX, maxX, minZ, maxZ } = ctx.collision.playable,
    edge = 40;
  const x0 = minX - edge,
    z0 = minZ - edge,
    nx = Math.ceil((maxX + edge - x0) / CELL),
    nz = Math.ceil((maxZ + edge - z0) / CELL);
  const canvas = h('canvas', { width: nx * SCALE, height: nz * SCALE }),
    pen = canvas.getContext('2d');
  const ground = h('canvas', { width: nx, height: nz }),
    wet = ctx.place.sound?.wet,
    k = SCALE / CELL;
  const heights = new Float32Array(nx * nz);
  let row = 0;

  function readRow(z) {
    for (let x = 0; x < nx; x++) heights[z * nx + x] = ctx.heightAt(x0 + x * CELL, z0 + z * CELL);
  }
  function paintGround() {
    const paper = ground.getContext('2d'),
      image = paper.createImageData(nx, nz);
    for (let z = 0, i = 0; z < nz; z++) {
      for (let x = 0; x < nx; x++, i++) {
        // light falls from the upper left, as on every shaded map
        const slope = heights[i] - heights[Math.max(0, z - 1) * nx + Math.max(0, x - 1)],
          lit = Math.max(-1, Math.min(1, slope * 0.45));
        const isWet = wet?.(x0 + x * CELL, z0 + z * CELL),
          to = lit > 0 ? COLOURS.high : COLOURS.low,
          from = isWet ? COLOURS.water : COLOURS.land;
        for (let c = 0; c < 3; c++) image.data[i * 4 + c] = from[c] + (to[c] - from[c]) * Math.abs(lit) * (isWet ? 0.2 : 0.8);
        image.data[i * 4 + 3] = 255;
      }
    }
    paper.putImageData(image, 0, 0);
  }
  function paintPlan() {
    pen.imageSmoothingEnabled = true;
    pen.drawImage(ground, 0, 0, canvas.width, canvas.height);
    pen.setTransform(k, 0, 0, k, -x0 * k, -z0 * k);
    pen.lineJoin = pen.lineCap = 'round';
    pen.strokeStyle = COLOURS.road;
    pen.globalAlpha = 0.8;
    pen.lineWidth = 3;
    pen.beginPath();
    ctx.layout.road?.forEach(([x, z], i) => (i ? pen.lineTo(x, z) : pen.moveTo(x, z)));
    pen.stroke();
    pen.globalAlpha = 1;
    pen.fillStyle = COLOURS.wall;
    for (const s of ctx.collision.shapes) {
      pen.save();
      pen.translate(s.x, s.z);
      if (s.type === 'circle') {
        pen.beginPath();
        pen.arc(0, 0, Math.max(0.6, s.r), 0, 7);
        pen.fill();
      } else {
        pen.rotate(-(s.rot || 0));
        pen.fillRect(-s.w / 2, -s.d / 2, s.w, s.d);
      }
      pen.restore();
    }
  }
  function read() {
    const end = performance.now() + SLICE;
    while (row < nz && performance.now() < end) readRow(row++);
    if (row < nz) {
      setTimeout(read, 14);
      return;
    }
    paintGround();
    paintPlan();
  }
  read();
  return { canvas, k, x0, z0, wide: nx * CELL, deep: nz * CELL };
}

function star(pen, x, y, size, fill) {
  pen.beginPath();
  STAR.forEach(([a, b], i) => pen[i ? 'lineTo' : 'moveTo'](x + (a / reach) * size, y + (b / reach) * size));
  pen.closePath();
  pen.fillStyle = fill;
  pen.fill();
  pen.lineWidth = 1.5;
  pen.strokeStyle = '#0f2553';
  pen.stroke();
}
function arrow(pen, size) {
  pen.beginPath();
  pen.moveTo(0, -size);
  pen.lineTo(size * 0.72, size * 0.85);
  pen.lineTo(0, size * 0.42);
  pen.lineTo(-size * 0.72, size * 0.85);
  pen.closePath();
  pen.fillStyle = COLOURS.white;
  pen.fill();
  pen.lineWidth = 2;
  pen.strokeStyle = '#0f2553';
  pen.stroke();
}

/** The small round map that turns with you, and the large one in the journal. marks(): { x, z, kind } of all there is to see; way(): points that lead to the goal. */
export function createMinimap(ctx, marks, way) {
  const plan = createPlan(ctx),
    size = 176,
    density = Math.min(2, devicePixelRatio || 1);
  const canvas = h('canvas', { width: size * density, height: size * density, ariaHidden: 'true' }),
    pen = canvas.getContext('2d');
  let shown = REACH.slow,
    clock = 0;

  function mark({ kind }, x, y) {
    if (kind === 'guard') {
      pen.beginPath();
      pen.arc(x, y, 4, 0, 7);
      pen.fillStyle = COLOURS.guard;
      pen.fill();
      return;
    }
    if (kind === 'gourd') {
      pen.beginPath();
      pen.arc(x, y, 2.6, 0, 7);
      pen.fillStyle = '#e8912c';
      pen.fill();
      return;
    }
    if (kind === 'camel') {
      pen.beginPath();
      pen.arc(x, y, 3.5, 0, 7);
      pen.fillStyle = COLOURS.road;
      pen.fill();
      return;
    }
    star(
      pen,
      x,
      y,
      kind === 'goal' ? 8 : 7,
      kind === 'goal' || kind === 'story'
        ? COLOURS.glaze
        : kind === 'play'
          ? COLOURS.rose
          : kind === 'exit' || kind === 'trader'
            ? COLOURS.white
            : COLOURS.gold,
    );
  }

  return {
    element: canvas,
    update(dt) {
      if ((clock -= dt) > 0) return;
      clock = 0.05;
      const { player } = ctx,
        { x, z } = player.position,
        yaw = player.flying || !player.onFoot ? player.heading + (ctx.input.state.lookX ?? 0) : player.heading;
      const want = player.flying ? REACH.sky : player.speed > 3 ? REACH.fast : REACH.slow;
      shown += (want - shown) * 0.05;
      const half = size / 2,
        scale = half / shown,
        turned = yaw + Math.PI;
      pen.setTransform(density, 0, 0, density, 0, 0);
      pen.clearRect(0, 0, size, size);
      pen.save();
      pen.beginPath();
      pen.arc(half, half, half - 2, 0, 7);
      pen.clip();
      pen.fillStyle = '#0f2553';
      pen.fillRect(0, 0, size, size);
      pen.translate(half, half);
      pen.rotate(turned);
      pen.scale(scale / plan.k, scale / plan.k);
      pen.drawImage(plan.canvas, -(x - plan.x0) * plan.k, -(z - plan.z0) * plan.k);
      pen.restore();
      const sin = Math.sin(turned),
        cos = Math.cos(turned),
        rim = half - 11;
      const points = way();
      if (points.length) {
        pen.save();
        pen.beginPath();
        pen.arc(half, half, half - 2, 0, 7);
        pen.clip();
        pen.beginPath();
        pen.moveTo(half, half);
        for (const p of points) {
          const dx = (p.x - x) * scale,
            dz = (p.z - z) * scale;
          pen.lineTo(half + dx * cos - dz * sin, half + dx * sin + dz * cos);
        }
        pen.lineJoin = 'round';
        pen.lineWidth = 3;
        pen.strokeStyle = COLOURS.glaze;
        pen.setLineDash([6, 4]);
        pen.stroke();
        pen.restore();
      }
      for (const it of marks()) {
        const dx = (it.x - x) * scale,
          dz = (it.z - z) * scale,
          d = Math.hypot(dx, dz),
          far = d > rim;
        if (far && (it.kind === 'giver' || it.kind === 'camel' || it.kind === 'gourd')) continue;
        const k = far ? rim / d : 1;
        mark(it, half + (dx * cos - dz * sin) * k, half + (dx * sin + dz * cos) * k);
      }
      pen.save();
      pen.translate(half, half);
      arrow(pen, 9);
      pen.restore();
    },
    /** The whole place, with west up where it is longer that way. */
    large(width, height) {
      const big = h('canvas', { width: width * density, height: height * density }),
        p = big.getContext('2d');
      const k = Math.min(width / plan.wide, height / plan.deep),
        left = (width - plan.wide * k) / 2,
        top = (height - plan.deep * k) / 2;
      const at = (it) => [left + (it.x - plan.x0) * k, top + (it.z - plan.z0) * k];
      p.scale(density, density);
      p.drawImage(plan.canvas, left, top, plan.wide * k, plan.deep * k);
      for (const it of marks())
        if (it.kind !== 'guard' && it.kind !== 'gourd')
          star(
            p,
            ...at(it),
            8,
            it.kind === 'goal' || it.kind === 'story'
              ? COLOURS.glaze
              : it.kind === 'play'
                ? COLOURS.rose
                : it.kind === 'giver'
                  ? COLOURS.gold
                  : COLOURS.white,
          );
      p.save();
      p.translate(...at(ctx.player.position));
      p.rotate(Math.PI - ctx.player.heading);
      arrow(p, 9);
      p.restore();
      big.style.width = `${width}px`;
      big.style.height = `${height}px`;
      return big;
    },
  };
}

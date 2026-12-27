import { STAR, DECAGON, BOWTIE, KITES, APOTHEM, patch } from '../girih.js';
import { clamp, smooth, mix, tint, noise, random, layer, trace, partial } from './draw.js';

/** The strips filmed from the real models by tools/opening/film.mjs. Sizes in pixels; `metres` is the height of one frame. */
export const PICTURES = ['camels', 'walker', 'city'];
const CAMEL = { w: 320, h: 262, metres: 3.436, front: 2.25, below: 0.06 },
  MAN = { w: 116, h: 164, metres: 1.98, front: 0.7, below: 0.03 };
const FRAMES = 24,
  PACE = 1.15,
  STRIDE = 1.49,
  STEP = 0.98; // metres a second, and metres to one round of 24 frames
/** Metres behind the man; kind 0 is ridden, kind 1 carries bales. */
const CAMELS = [
  { at: 4.6, kind: 0, size: 1.02, phase: 0 },
  { at: 9.3, kind: 1, size: 0.97, phase: 0.37 },
  { at: 13.8, kind: 1, size: 0.93, phase: 0.71 },
  { at: 18.4, kind: 1, size: 0.99, phase: 0.16 },
  { at: 22.9, kind: 1, size: 0.95, phase: 0.55 },
];

/** Colours by night and at sunrise. */
const SKY = [
  [0, '#0b1a44', '#15316b'],
  [0.55, '#122a60', '#2c5a9f'],
  [1, '#1d3f7c', '#7c8fb4'],
];
const HILLS = [
  { y: -0.02, tall: 0.15, wave: 430, drift: 0.008, seed: 5, night: '#2b549a', day: '#b9a3bd', peaks: true },
  { y: 0.02, tall: 0.085, wave: 300, drift: 0.02, seed: 17, night: '#1f4484', day: '#a5839c', peaks: true },
];
const DUNES = [
  { y: 0.05, tall: 0.02, wave: 300, drift: 0.07, seed: 3, night: '#24498a', day: '#c08d80', rim: 0.35 },
  { y: 0.2, tall: 0.06, wave: 520, drift: 0.17, seed: 21, night: '#1f417e', day: '#b57f69', rim: 0.7 },
  { y: 0.46, tall: 0.085, wave: 760, drift: 0.38, seed: 34, night: '#1a3870', day: '#a56e58', rim: 1 },
];
const GROUND = { night: '#16305f', day: '#8a5848' },
  DEEP = '#081230',
  STRAP = '#eef2ec';
const TILE = { star: '#2250a6', heart: '#2f9fa4', kite: '#c99c62', field: '#13306c' };

/**
 * A caravan walks through the last of the night toward Samarkand. How light it is shows how much has loaded: a
 * ten-pointed star is drawn over the city, light spreads from it across a sky of tiles, and when everything is ready
 * the star opens as a window onto the street. Runs in a worker, so it never waits for the 3D scene being built.
 */
export function createScene(canvas, { still = false, onOpened, onGone }) {
  const g = canvas.getContext('2d');
  const pictures = {},
    dark = {};
  let w = 1,
    h = 1,
    dpr = 1,
    asked = 1,
    L = null,
    tiles = [],
    stars = [],
    motes = [],
    tufts = [];
  const art = {};
  let goal = 0,
    laid = 0,
    day = 0,
    ready = false,
    opened = 0,
    leaving = 0,
    told = false,
    gone = false;
  let t = 0,
    walked = 0,
    ground = 0,
    lead = null,
    shown = 0,
    slow = 0,
    stale = true;

  function resize(width, height, ratio) {
    w = width;
    h = height;
    asked = Math.min(ratio, 2);
    setSharpness(slow > 40 ? 1 : asked);
  }
  function setSharpness(ratio) {
    dpr = ratio;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    const tall = w < h * 0.9;
    L = tall
      ? {
          tall,
          unit: Math.min(w * 0.215, h * 0.118),
          cx: w * 0.5,
          cy: h * 0.235,
          horizon: h * 0.475,
          road: h * 0.592,
          metre: Math.min(h * 0.03, w * 0.07),
          from: 0.42,
          to: 0.13,
          city: Math.min(w * 0.62, h * 0.36),
        }
      : {
          tall,
          unit: Math.min(h * 0.18, w * 0.108),
          cx: w * 0.665,
          cy: h * 0.345,
          horizon: h * 0.72,
          road: h * 0.905,
          metre: Math.min(h * 0.0565, w * 0.034),
          from: 0.66,
          to: 0.445,
          city: Math.min(w * 0.25, h * 0.42),
        };
    lead ??= L.from;
    lead = clamp(lead, L.to, L.from);
    const reach = Math.hypot(Math.max(L.cx, w - L.cx), Math.max(L.cy, L.horizon - L.cy)) / L.unit + 2;
    tiles = patch(reach)
      .map((c) => ({ ...c, px: L.cx + c.x * L.unit, py: L.cy + c.y * L.unit }))
      .filter((c) => c.py < L.horizon + L.unit * 2);
    paintTiles();
    paintLights();
    scatter();
    stale = true;
  }

  /** The tiled sky twice: scratched lines, and glazed and lit. */
  function paintTiles() {
    const paint = (draw) =>
      layer(w * dpr, (L.horizon + 4) * dpr, (q) => {
        for (const c of tiles) {
          q.setTransform(dpr * L.unit, 0, 0, dpr * L.unit, dpr * c.px, dpr * c.py);
          q.lineJoin = 'miter';
          draw(q, c);
        }
      });
    art.lines = paint((q) => {
      q.strokeStyle = '#cfe0f4';
      q.lineWidth = 1.1 / L.unit;
      q.beginPath();
      trace(q, STAR);
      for (const k of KITES) trace(q, k);
      q.stroke();
    });
    art.glazed = paint((q, c) => {
      const r = random(Math.round(c.x * 31 + c.y * 57)),
        fill = (points, colour, alpha = 1) => {
          q.globalAlpha = alpha;
          q.beginPath();
          trace(q, points);
          q.fillStyle = colour;
          q.fill();
        };
      fill(DECAGON, TILE.field);
      fill(BOWTIE, TILE.field);
      if (c.d < 0.01) {
        for (const k of KITES) fill(k, TILE.kite, 0.9);
        q.globalAlpha = 1;
        q.strokeStyle = STRAP;
        q.lineWidth = 0.05;
        q.beginPath();
        for (const k of KITES) trace(q, k);
        q.stroke();
        return;
      }
      fill(STAR, TILE.star, 0.78 + r() * 0.22);
      for (const k of KITES) fill(k, TILE.kite, 0.75 + r() * 0.25);
      q.save();
      q.scale(0.46, 0.46);
      q.rotate(Math.PI / 10);
      fill(STAR, TILE.heart, 0.8 + r() * 0.2);
      q.restore();
      q.globalAlpha = 1;
      q.strokeStyle = STRAP;
      q.lineWidth = 0.05;
      q.beginPath();
      trace(q, STAR);
      for (const k of KITES) trace(q, k);
      q.stroke();
    });
    art.mask = layer(w * dpr, (L.horizon + 4) * dpr);
  }

  /** Soft lights that are only moved and turned later: rays, a glow and a grain that hides steps in the dark blues. */
  function paintLights() {
    if (art.glow) return;
    art.glow = layer(256, 256, (q) => {
      const r = q.createRadialGradient(128, 128, 0, 128, 128, 128);
      for (let i = 0; i <= 10; i++) r.addColorStop(i / 10, `rgba(255,255,255,${(1 - i / 10) ** 2.2})`);
      q.fillStyle = r;
      q.fillRect(0, 0, 256, 256);
    });
    const rays = (count, sharp, seed) =>
      layer(768, 768, (q) => {
        const r = random(seed),
          cone = q.createConicGradient(0, 384, 384),
          n = count * 16,
          one = Array.from({ length: count }, () => 0.35 + r() * 0.65);
        for (let i = 0; i <= n; i++)
          cone.addColorStop(
            i / n,
            `rgba(255,226,178,${Math.max(0, Math.cos((i / 16) * Math.PI * 2)) ** sharp * one[Math.round(i / 16) % count]})`,
          );
        q.fillStyle = cone;
        q.fillRect(0, 0, 768, 768);
        const fade = q.createRadialGradient(384, 384, 40, 384, 384, 384);
        for (let i = 0; i <= 8; i++) fade.addColorStop(i / 8, `rgba(0,0,0,${(1 - i / 8) ** 1.6})`);
        q.globalCompositeOperation = 'destination-in';
        q.fillStyle = fade;
        q.fillRect(0, 0, 768, 768);
      });
    art.rays = [rays(10, 2.5, 4), rays(14, 5, 9)];
    art.grain = layer(192, 192, (q) => {
      const r = random(77),
        d = q.createImageData(192, 192);
      for (let i = 0; i < d.data.length; i += 4) {
        const v = r() * 255;
        d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
        d.data[i + 3] = 6;
      }
      q.putImageData(d, 0, 0);
    });
  }

  function scatter() {
    const r = random(1420),
      n = Math.round(clamp((w * L.horizon) / 4200, 60, 260));
    stars = Array.from({ length: n }, () => ({
      x: r() * w,
      y: r() ** 1.25 * L.horizon * 0.96,
      size: 0.5 + r() ** 5 * 1.7,
      speed: 0.5 + r() * 2.2,
      phase: r() * 6.3,
    }));
    motes = Array.from({ length: L.tall ? 22 : 44 }, () => ({
      x: r(),
      y: r(),
      size: 1 + r() ** 3 * 3.2,
      speed: 0.4 + r(),
      phase: r() * 6.3,
    }));
    tufts = Array.from({ length: 46 }, () => ({
      x: r() * 46,
      y: r(),
      size: 0.16 + r() * 0.26,
      blades: 4 + Math.floor(r() * 5),
      seed: r() * 9,
      stone: r() < 0.42,
    }));
  }

  // ---- one frame -------------------------------------------------------------------------------------------------------
  const glow = (x, y, radius, alpha, colour) => {
    if (alpha <= 0.003) return;
    const r = g.createRadialGradient(x, y, 0, x, y, radius);
    for (let i = 0; i <= 6; i++) r.addColorStop(i / 6, tint(colour, alpha * (1 - i / 6) ** 1.9));
    g.fillStyle = r;
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  };

  function drawSky() {
    const sky = g.createLinearGradient(0, 0, 0, L.horizon);
    for (const [at, night, light] of SKY) sky.addColorStop(at, mix(night, light, day * (at < 0.4 ? 1 : 0.85)));
    g.fillStyle = sky;
    g.fillRect(-w, -h, w * 3, L.horizon + h + 4);
    // the light under the horizon, before and after the sun is up
    const wide = Math.max(w * 0.42, h * 0.5);
    glow(L.cx, L.horizon, wide * 1.35, 0.2 + 0.42 * day, mix('#4a86b8', '#f0a45e', day));
    glow(L.cx, L.horizon, wide * 0.75, 0.1 + 0.66 * day, mix('#6fb6c8', '#ffd08a', day));
  }

  function drawTiles() {
    g.globalAlpha = 0.085 + 0.05 * day;
    g.drawImage(art.lines, 0, 0, w, L.horizon + 4);
    g.globalAlpha = 1;
    // where light falls the glaze shows: a wide pool that grows out of the star, and two that wander like light on water
    const q = art.mask.getContext('2d'),
      H = L.horizon,
      blob = (x, y, r, a) => {
        q.globalAlpha = a;
        q.drawImage(art.glow, x - r, y - r, r * 2, r * 2);
      };
    q.setTransform(dpr, 0, 0, dpr, 0, 0);
    q.globalCompositeOperation = 'source-over';
    q.clearRect(0, 0, w, H + 4);
    const size = Math.min(w, h * 1.5);
    blob(L.cx, L.cy, L.unit * 2.1 + size * 0.62 * laid, 0.3 + 0.7 * laid);
    blob(w * (0.5 + 0.52 * Math.sin(t * 0.21 + 0.6)), H * (0.42 + 0.32 * Math.sin(t * 0.33)), size * 0.34, 0.62);
    blob(w * (0.55 + 0.5 * Math.sin(t * 0.16 + 3.4)), H * (0.36 + 0.3 * Math.cos(t * 0.27)), size * 0.25, 0.5);
    q.globalAlpha = 1;
    q.globalCompositeOperation = 'source-in';
    q.setTransform(1, 0, 0, 1, 0, 0);
    q.drawImage(art.glazed, 0, 0);
    // tiles thin out toward the ground, where the dawn is
    q.globalCompositeOperation = 'destination-out';
    q.setTransform(dpr, 0, 0, dpr, 0, 0);
    const low = q.createLinearGradient(0, H * 0.55, 0, H * 0.97);
    low.addColorStop(0, 'rgba(0,0,0,0)');
    low.addColorStop(1, 'rgba(0,0,0,1)');
    q.fillStyle = low;
    q.fillRect(0, H * 0.55, w, H * 0.45 + 4);
    g.globalAlpha = 0.62 + 0.2 * laid;
    g.drawImage(art.mask, 0, 0, w, H + 4);
    g.globalAlpha = 1;
  }

  function drawStars() {
    const night = 1 - smooth(day * 1.25);
    if (night < 0.01) return;
    g.fillStyle = '#f4f1e4';
    for (const s of stars) {
      g.globalAlpha = night * (0.45 + 0.45 * Math.sin(t * s.speed + s.phase));
      g.beginPath();
      g.arc(s.x, s.y, s.size, 0, 6.3);
      g.fill();
    }
    // the hearts of the tiles are stars too
    g.globalCompositeOperation = 'lighter';
    for (const [i, c] of tiles.entries()) {
      if (c.d < 0.01 || c.py > L.horizon * 0.9) continue;
      const shine = Math.max(0, Math.sin(t * 0.55 + i * 2.4)) ** 6,
        r = L.unit * (0.1 + 0.34 * shine);
      g.globalAlpha = night * (0.25 + 0.6 * shine);
      g.drawImage(art.glow, c.px - r, c.py - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    // the thin moon of an old month, its lit side toward the sun that is still below the ground
    const x = L.tall ? w * 0.84 : w * 0.445,
      y = L.tall ? h * 0.075 : h * 0.15,
      r = Math.min(w, h) * 0.021;
    glow(x, y, r * 6, 0.22 * night, '#cfe2f2');
    g.save();
    g.translate(x, y);
    g.rotate(L.tall ? 2.0 : 0.75);
    g.globalAlpha = night;
    g.fillStyle = '#f3eedc';
    g.beginPath();
    g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    g.ellipse(0, 0, r * 0.74, r, 0, Math.PI / 2, -Math.PI / 2, true);
    g.fill();
    g.restore();
  }

  function drawStar(cut) {
    const R = APOTHEM * L.unit,
      breath = 1 + 0.05 * Math.sin(t * 1.3),
      flash = opened > 0 && opened < 1 ? Math.sin(opened * Math.PI) : 0;
    g.globalCompositeOperation = 'lighter';
    for (const [i, r] of art.rays.entries()) {
      const size = R * (i ? 5.4 : 4.2) * (0.8 + 0.3 * laid);
      g.save();
      g.translate(L.cx, L.cy);
      g.rotate((i ? -0.045 : 0.032) * t);
      g.globalAlpha = clamp((0.1 + 0.24 * laid) * breath + flash * 0.35, 0, 1);
      g.drawImage(r, -size, -size, size * 2, size * 2);
      g.restore();
    }
    g.globalAlpha = 1;
    glow(L.cx, L.cy, R * 2.1 * breath, 0.16 + 0.26 * laid + 0.4 * flash, mix('#5fb4cf', '#ffd79a', laid));
    g.globalCompositeOperation = 'source-over';
    g.save();
    g.translate(L.cx, L.cy);
    g.scale(L.unit, L.unit);
    g.lineJoin = 'miter';
    g.beginPath();
    trace(g, STAR);
    const heart = g.createRadialGradient(0, 0, 0, 0, 0, APOTHEM);
    heart.addColorStop(0, mix('#2f66b4', '#fff0cf', laid));
    heart.addColorStop(0.5, mix('#1d4a9c', '#f3bd74', laid));
    heart.addColorStop(1, mix('#16387c', '#c9744a', laid));
    g.fillStyle = heart;
    g.globalAlpha = 0.92;
    g.fill();
    g.globalAlpha = 1;
    if (cut > 0) {
      g.globalCompositeOperation = 'destination-out';
      g.globalAlpha = cut;
      g.beginPath();
      trace(g, STAR);
      g.fill();
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    // the outline is the measure of the loading; a spark runs at its head
    g.strokeStyle = 'rgba(226,236,240,.30)';
    g.lineWidth = 0.02;
    g.beginPath();
    trace(g, STAR);
    g.stroke();
    g.strokeStyle = STRAP;
    g.lineWidth = 0.06;
    const head = partial(g, STAR, laid);
    g.restore();
    if (laid < 1) {
      g.globalCompositeOperation = 'lighter';
      glow(L.cx + head[0] * L.unit, L.cy + head[1] * L.unit, L.unit * (0.42 + 0.08 * Math.sin(t * 9)), 0.95, '#ffe2a8');
      g.globalCompositeOperation = 'source-over';
    }
  }

  /** A line of mountains or dunes across the picture. */
  function hills({ y, tall, wave, drift, seed, night, day: light, peaks, rim }, base, depth) {
    const shift = ground * drift,
      size = L.tall ? 0.6 : 1,
      foot = base + depth * y,
      high = h * tall * (L.tall ? 0.6 : 1);
    const top = peaks
      ? (x) => {
          const a = noise((x - shift) / (wave * size), seed, 1),
            b = noise((x - shift) / (wave * size * 0.42), seed + 4, 3);
          return foot - high * (0.25 * a + 0.75 * (1 - Math.abs(2 * b - 1)) * (0.35 + 0.65 * a));
        }
      : (x) => foot + high * (0.45 - noise((x - shift) / (wave * size), seed, 2));
    const line = [];
    for (let x = -8; x <= w + 8; x += peaks ? 4 : 7) line.push([x, top(x)]);
    g.beginPath();
    g.moveTo(-w, h * 2);
    for (const q of line) g.lineTo(...q);
    g.lineTo(w * 2, h * 2);
    g.closePath();
    const colour = mix(night, light, day),
      f = g.createLinearGradient(0, foot - high * 0.6, 0, foot + h * (peaks ? 0.03 : 0.15));
    f.addColorStop(0, mix(colour, peaks ? mix('#3d6db0', '#e9d3cf', day) : mix('#3f73b2', '#f0bb8c', day), peaks ? 0.35 : 0.3));
    // mountains sink into the haze, dunes into their own shade
    f.addColorStop(1, peaks ? mix(colour, mix('#3a6eae', '#f0bd92', day), 0.65) : mix(colour, mix('#0d2150', '#5a3a42', day), 0.62));
    g.fillStyle = f;
    g.fill();
    if (!rim) return; // the crest catches the light under the star
    const e = g.createLinearGradient(L.cx - w * 0.42, 0, L.cx + w * 0.42, 0);
    for (const [at, a] of [
      [0, 0],
      [0.5, 1],
      [1, 0],
    ])
      e.addColorStop(at, tint(mix('#8cc4e4', '#ffdca8', day), a * rim * (0.28 + 0.42 * day)));
    g.beginPath();
    for (const q of line) g.lineTo(...q);
    g.strokeStyle = e;
    g.lineWidth = 1.4;
    g.stroke();
  }

  function drawCity() {
    const p = pictures.city;
    if (!p) return;
    const cw = L.city,
      ch = (cw * p.height) / p.width,
      x = L.cx - cw * 0.5,
      y = L.horizon + h * 0.014 - ch * 0.93;
    g.globalAlpha = shown;
    g.drawImage(dark.city, x, y, cw, ch);
    g.globalAlpha = shown * (0.22 + 0.66 * smooth(day * 1.1));
    g.drawImage(p, x, y, cw, ch);
    g.globalAlpha = 1;
    // morning mist over the gardens at its foot
    g.save();
    g.translate(L.cx, L.horizon + h * 0.012);
    g.scale(1, 0.085);
    glow(0, 0, cw * 1.1, 0.34 + 0.3 * day, mix('#3a6aa4', '#e8b691', day));
    g.restore();
  }

  const roadAt = (x) => L.road + L.metre * 0.34 * (noise((x - ground) / (L.metre * 15), 55, 2) - 0.5);
  /** One figure of a strip with its feet on the road. x is where the man or the camel's middle is. */
  function figure(sheet, S, x, phase, row, size) {
    const m = L.metre * size,
      W = (S.w / S.h) * S.metres * m,
      H = S.metres * m;
    if (x - S.front * m > w || x + W < 0) return;
    const f = Math.floor((((phase % 1) + 1) % 1) * FRAMES),
      sx = (f % 12) * S.w,
      sy = (row * 2 + Math.floor(f / 12)) * S.h,
      y = roadAt(x),
      left = x - S.front * m;
    const draw = (p, top, height) => g.drawImage(p, sx + 0.5, sy + 0.5, S.w - 1, S.h - 1, left, top, W, height);
    // the sun is behind them: the shadow falls toward us
    g.save();
    g.translate(0, y + S.below * m);
    g.transform(1, 0, ((L.cx - x) / w) * 0.9, 1, 0, 0);
    g.scale(1, -0.26);
    g.globalAlpha = shown * (0.3 + 0.12 * day);
    draw(dark[sheet], -H, H);
    g.restore();
    g.globalAlpha = shown;
    draw(dark[sheet], y - H + S.below * m, H);
    g.globalAlpha = shown * (0.34 + 0.66 * smooth(day * 1.15));
    draw(pictures[sheet], y - H + S.below * m, H);
    g.globalAlpha = 1;
  }

  function drawCaravan() {
    const m = L.metre,
      x0 = lead * w;
    g.fillStyle = mix(GROUND.night, GROUND.day, day);
    g.beginPath();
    g.moveTo(-w, h * 2);
    for (let x = -8; x <= w + 8; x += 10) g.lineTo(x, roadAt(x) - m * 0.42 - 3 * noise((x - ground) / 90, 12, 2));
    g.lineTo(w * 2, h * 2);
    g.closePath();
    const f = g.createLinearGradient(0, L.road - m * 0.8, 0, Math.min(h, L.road + (L.tall ? h * 0.16 : h * 0.12)));
    f.addColorStop(0, mix(mix(GROUND.night, GROUND.day, day), mix('#3f72b0', '#f0b684', day), 0.42));
    f.addColorStop(0.35, mix(GROUND.night, GROUND.day, day));
    f.addColorStop(1, DEEP);
    g.fillStyle = f;
    g.fill();
    // stones and camel thorn go by
    g.strokeStyle = mix('#0d1f49', '#4a2f33', day);
    g.fillStyle = g.strokeStyle;
    g.lineWidth = Math.max(1, m * 0.018);
    for (const s of tufts) {
      const x = ((((s.x * m + ground) % (46 * m)) + 46 * m) % (46 * m)) - m,
        y = roadAt(x) - m * 0.28 + s.y * m * 1.5;
      if (x > w + m) continue;
      if (s.stone) {
        g.beginPath();
        g.ellipse(x, y, m * s.size * 0.42, m * s.size * 0.2, 0, 0, 6.3);
        g.fill();
        continue;
      }
      g.beginPath();
      for (let i = 0; i < s.blades; i++) {
        const a = (i / (s.blades - 1) - 0.5) * 1.7,
          l = m * s.size * (1 - 0.3 * Math.abs(a));
        g.moveTo(x, y);
        g.quadraticCurveTo(x + a * l * 0.3, y - l * 0.6, x + a * l + Math.sin(t * 1.6 + s.seed + i) * m * 0.02, y - l);
      }
      g.stroke();
    }
    if (!pictures.camels || !pictures.walker) return;
    // nose ropes, from each camel to the one before
    g.strokeStyle = mix('#0b1738', '#3a2620', day);
    g.lineWidth = Math.max(0.8, m * 0.022);
    g.globalAlpha = shown * 0.9;
    CAMELS.forEach((c, i) => {
      if (!i) return;
      const before = CAMELS[i - 1],
        ax = x0 + (before.at + 0.95) * m,
        ay = roadAt(ax) - 1.6 * m * before.size,
        bx = x0 + (c.at - 1.86 * c.size) * m,
        by = roadAt(bx) - 1.88 * m * c.size;
      g.beginPath();
      g.moveTo(ax, ay);
      g.quadraticCurveTo((ax + bx) / 2, Math.max(ay, by) + m * (0.42 + 0.05 * Math.sin(t * 2.6 + i)), bx, by);
      g.stroke();
    });
    g.globalAlpha = 1;
    for (const c of [...CAMELS].reverse()) figure('camels', CAMEL, x0 + c.at * m, walked / STRIDE / c.size + c.phase, c.kind, c.size);
    figure('walker', MAN, x0, walked / STEP, 0, 0.98);
    // dust from their feet
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      const c = CAMELS[i % CAMELS.length],
        a = (t * 0.42 + i * 0.37) % 1,
        x = x0 + (c.at + (i % 3) * 0.5 - 0.4) * m + a * m * 1.5,
        r = m * (0.25 + 0.8 * a);
      g.globalAlpha = shown * (0.03 + 0.1 * day) * Math.sin(a * Math.PI);
      g.drawImage(art.glow, x - r, roadAt(x) - r * 0.55, r * 2, r * 0.9);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  function drawAir() {
    g.globalCompositeOperation = 'lighter';
    for (const p of motes) {
      const x = ((((p.x + t * 0.006 * p.speed) % 1) + 1) % 1) * w,
        y =
          L.horizon * 0.5 + (L.road - L.horizon * 0.5) * ((((p.y - t * 0.01 * p.speed) % 1) + 1) % 1) + Math.sin(t * p.speed + p.phase) * 8,
        r = p.size * 2.6;
      g.globalAlpha =
        (0.1 + 0.5 * day) * (0.5 + 0.5 * Math.sin(t * 1.1 * p.speed + p.phase)) * clamp(1.5 - Math.abs(x - L.cx) / (w * 0.4), 0, 1);
      g.drawImage(art.glow, x - r, y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    // quiet and dark behind the words
    const calm = L.tall ? g.createLinearGradient(0, L.road + L.metre * 0.3, 0, h * 0.7) : g.createLinearGradient(w * 0.3, 0, w * 0.5, 0);
    calm.addColorStop(L.tall ? 0 : 1, 'rgba(8,18,48,0)');
    calm.addColorStop(L.tall ? 1 : 0, `rgba(8,18,48,${L.tall ? 0.85 : 0.3 + 0.45 * day})`);
    g.fillStyle = calm;
    if (L.tall) g.fillRect(0, L.road, w, h - L.road);
    else g.fillRect(0, 0, w * 0.5, h);
    g.fillStyle = g.createPattern(art.grain, 'repeat');
    g.fillRect(0, 0, w, h);
  }

  function draw() {
    const zoom = leaving ? 1 + 15 * leaving ** 2.6 : 1,
      k = dpr * zoom;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(k, 0, 0, k, dpr * L.cx * (1 - zoom), dpr * L.cy * (1 - zoom));
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    drawSky();
    drawTiles();
    drawStars();
    drawStar(opened);
    const depth = L.road - L.horizon;
    for (const layer of HILLS) hills(layer, L.horizon, depth);
    drawCity();
    for (const layer of DUNES) hills(layer, L.horizon, depth);
    drawCaravan();
    if (!leaving) drawAir();
    // through the star: everything around it thins out at the end
    if (leaving > 0.72) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'destination-out';
      g.globalAlpha = (leaving - 0.72) / 0.28;
      g.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  /** seconds: time since the last frame */
  function step(seconds) {
    if (gone || !L) return;
    // a weak computer gets a coarser picture rather than a jerky one
    if (!still && dpr > 1) {
      slow = seconds > 0.026 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 40) setSharpness(1);
    }
    const dt = Math.min(0.05, seconds),
      before = laid + opened + leaving + shown;
    if (pictures.camels && pictures.walker) shown = still ? 1 : Math.min(1, shown + dt / 0.8);
    if (still) {
      laid = goal;
      day = smooth(laid);
      if (ready) opened = 1;
      if (leaving) leaving = 1;
      lead = L.to;
    } else {
      t += dt;
      laid = Math.min(goal, laid + dt * Math.max(ready ? 0.45 : 0.12, (goal - laid) * (ready ? 3 : 1.6)));
      day += (smooth(laid) - day) * Math.min(1, dt * 2.2);
      if (ready && laid >= 1) opened = Math.min(1, opened + dt / 1.1);
      if (leaving) leaving = Math.min(1, leaving + dt / 1.7);
      // the picture follows the caravan more and more; feet and ground always agree
      const pace = PACE * L.metre,
        ahead = Math.min(pace * 0.6, (lead - L.to) * w * 0.22);
      walked += PACE * dt;
      lead -= (ahead * dt) / w;
      ground += (pace - ahead) * dt;
    }
    if (!still || stale || before !== laid + opened + leaving + shown) {
      draw();
      stale = false;
    }
    if (opened >= 1 && !told) {
      told = true;
      onOpened?.();
    }
    if (leaving >= 1) {
      gone = true;
      onGone?.();
    }
  }

  function addPicture(name, picture) {
    pictures[name] = picture;
    stale = true;
    dark[name] = layer(picture.width, picture.height, (q) => {
      q.drawImage(picture, 0, 0);
      q.globalCompositeOperation = 'source-in';
      q.fillStyle = name === 'city' ? '#1a3a78' : '#0a1738';
      q.fillRect(0, 0, picture.width, picture.height);
    });
  }

  return {
    resize,
    step,
    addPicture,
    setGoal(v) {
      goal = Math.max(goal, v);
    },
    setReady() {
      ready = true;
      goal = 1;
    },
    leave() {
      leaving ||= 0.0001;
    },
  };
}

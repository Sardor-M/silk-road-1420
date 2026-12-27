import * as THREE from 'three/webgpu';
import { exp, Fn, fract, length, positionGeometry, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';

/** Flat things in front of the land, placed in CSS pixels: names, the stars of the places, the year. */
export function createOverlay(scene, screen) {
  const square = new THREE.PlaneGeometry(1, 1);
  /** paint(u) returns a vec4 of colour and opacity; `box` is centre x, centre y, width, height. */
  function flat(paint, order) {
    const u = { box: uniform(new THREE.Vector4(0, 0, 1, 1)), strength: uniform(0) };
    const material = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const spot = u.box.xy
      .add(positionGeometry.xy.mul(vec2(1, -1)).mul(u.box.zw))
      .div(screen)
      .mul(2)
      .sub(1);
    material.vertexNode = vec4(spot.x, spot.y.negate(), 0, 1);
    const colour = paint(u);
    material.colorNode = colour.rgb;
    material.opacityNode = colour.a.mul(u.strength);
    const mesh = new THREE.Mesh(square, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    mesh.visible = false;
    scene.add(mesh);
    return {
      mesh,
      u,
      show(x, y, w, h, strength) {
        mesh.visible = strength > 0.004;
        u.box.value.set(x, y, w, h);
        u.strength.value = strength;
      },
    };
  }

  function picture(map, order) {
    return flat(() => {
      const c = texture(map, uv());
      return vec4(c.rgb, c.a);
    }, order);
  }
  return { flat, picture };
}

function canvasTexture(canvas) {
  const map = new THREE.CanvasTexture(canvas);
  Object.assign(map, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    premultiplyAlpha: false,
    anisotropy: 1,
  });
  return map;
}

/** Draws words once, sharply. Returns { map, width, height } in CSS pixels. */
export function writeText(words, { size, ratio, colour = '#fffdf4', halo = 'rgba(9,18,44,0.85)', spacing = 0 }) {
  const probe = new OffscreenCanvas(4, 4).getContext('2d'),
    font = `${size * ratio}px Amiri, Georgia, serif`;
  probe.font = font;
  probe.letterSpacing = `${spacing * ratio}px`;
  const pad = 10,
    width = Math.ceil(probe.measureText(words).width / ratio) + pad * 2,
    height = Math.ceil(size * 1.5) + pad;
  const canvas = new OffscreenCanvas(Math.ceil(width * ratio), Math.ceil(height * ratio)),
    g = canvas.getContext('2d');
  g.font = font;
  g.letterSpacing = `${spacing * ratio}px`;
  g.textBaseline = 'alphabetic';
  g.fillStyle = colour;
  const x = pad * ratio,
    y = (pad / 2 + size * 1.06) * ratio;
  g.shadowColor = halo;
  g.shadowBlur = 5 * ratio;
  g.fillText(words, x, y);
  g.shadowBlur = 1.5 * ratio;
  g.fillText(words, x, y);
  g.shadowBlur = 0;
  g.fillText(words, x, y);
  return { map: canvasTexture(canvas), width, height };
}

/** The light round a star that is pointed at. */
export function drawGlow(side = 128) {
  const canvas = new OffscreenCanvas(side, side),
    g = canvas.getContext('2d'),
    c = side / 2;
  const light = g.createRadialGradient(c, c, c * 0.3, c, c, c);
  light.addColorStop(0, 'rgba(255,238,196,0.75)');
  light.addColorStop(0.45, 'rgba(255,232,180,0.24)');
  light.addColorStop(1, 'rgba(255,232,180,0)');
  g.fillStyle = light;
  g.fillRect(0, 0, side, side);
  return canvasTexture(canvas);
}

/** The eight-pointed star of the tile makers: white glaze round cobalt, turquoise at heart. */
export function drawStar(ratio, side = 64) {
  const canvas = new OffscreenCanvas(side * ratio, side * ratio),
    g = canvas.getContext('2d'),
    c = (side * ratio) / 2;
  const star = (radius, colour, turn = 0) => {
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 ? radius * 0.765 : radius,
        a = (i * Math.PI) / 8 + turn;
      g[i ? 'lineTo' : 'moveTo'](c + Math.sin(a) * r, c - Math.cos(a) * r);
    }
    g.closePath();
    g.fillStyle = colour;
    g.fill();
  };
  g.shadowColor = 'rgba(9,18,44,0.7)';
  g.shadowBlur = 6 * ratio;
  star(c * 0.86, '#fbfaf2');
  g.shadowBlur = 0;
  star(c * 0.7, '#1c418d');
  star(c * 0.46, '#fbfaf2');
  star(c * 0.34, '#52c0bf');
  return canvasTexture(canvas);
}

/** Soft rings that spread over the ground from a place. */
export function ringPaint(time) {
  return () =>
    Fn(() => {
      const d = length(uv().sub(0.5)).mul(2),
        wave = fract(time.mul(0.35)),
        ring = exp(d.sub(wave.mul(0.9)).mul(16).pow(2).negate()).mul(wave.oneMinus());
      return vec4(
        vec3(1, 0.86, 0.55),
        ring
          .mul(0.8)
          .add(exp(d.mul(d).mul(-7)).mul(0.55))
          .mul(smoothstep(1, 0.8, d)),
      );
    })();
}
export const stemPaint = () => vec4(vec3(1, 0.93, 0.74), smoothstep(0, 0.6, uv().y).mul(0.55).add(0.35));

/** The year on four wheels, like the counter of a clock. */
export function createYear(overlay, ratio) {
  const SIZE = 132,
    WIDE = SIZE * 0.62,
    TALL = SIZE * 1.02;
  const canvas = new OffscreenCanvas(Math.ceil(WIDE * ratio), Math.ceil(TALL * ratio * 11)),
    g = canvas.getContext('2d');
  g.font = `${SIZE * ratio}px Amiri, Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#fffdf4';
  g.shadowColor = 'rgba(38,46,84,0.62)';
  g.shadowBlur = 7 * ratio;
  for (let i = 0; i <= 10; i++) g.fillText(String(i % 10), canvas.width / 2, (i + 0.76) * TALL * ratio);
  const map = canvasTexture(canvas);
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  const wheels = [0, 1, 2, 3].map(() => {
    const turn = uniform(0);
    const wheel = overlay.flat(
      () =>
        Fn(() => {
          const y = uv().y.oneMinus(),
            row = turn.add(y),
            c = texture(map, vec2(uv().x, row.div(11).oneMinus()));
          return vec4(c.rgb, c.a.mul(smoothstep(0, 0.16, y)).mul(smoothstep(1, 0.84, y)));
        })(),
      30,
    );
    return { ...wheel, turn };
  });
  function show(year, x, y, scale, strength) {
    let carry = 0;
    for (let i = 3; i >= 0; i--) {
      const unit = 10 ** (3 - i),
        digit = i === 3 ? year % 10 : (Math.floor(year / unit) % 10) + carry;
      carry = Math.max(0, digit - 9);
      wheels[i].turn.value = digit;
      wheels[i].show(x + (i - 1.5) * WIDE * 0.86 * scale, y, WIDE * scale, TALL * scale, strength);
    }
  }
  return { show };
}

/** The small mark of a town. */
export function drawDot(ratio) {
  const side = Math.round(9 * ratio) + 2,
    canvas = new OffscreenCanvas(side, side),
    g = canvas.getContext('2d');
  const disc = (radius, colour) => {
    g.beginPath();
    g.arc(side / 2, side / 2, side * radius, 0, 7);
    g.fillStyle = colour;
    g.fill();
  };
  disc(0.42, 'rgba(12,20,40,0.8)');
  disc(0.27, '#eef2ec');
  return canvasTexture(canvas);
}

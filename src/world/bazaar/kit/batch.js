import * as THREE from 'three/webgpu';
import { LAYER_INDEX, LAYERS } from '../layers.js';
import { EDGE_RANGE } from '../../../surfaces/weather.js';
import { noise3 } from './random.js';

const colour = new THREE.Color();
const tints = new Map();
/** sRGB hex -> square root of the linear colour / 1.5, which is what the shader undoes. */
function tintOf(hex) {
  if (!tints.has(hex)) {
    colour.set(hex);
    tints.set(
      hex,
      [colour.r, colour.g, colour.b].map((c) => Math.sqrt(c / 1.5)),
    );
  }
  return tints.get(hex);
}
const clamp8 = (x) => (x < 0 ? 0 : x > 1 ? 255 : x * 255 + 0.5) | 0;

/**
 * Collects many shapes into one mesh. A style says how a shape looks:
 *   { layer, tint, rough, metal, glow, sway, shift, warp, care }
 * rough multiplies the layer's roughness (1 = as painted), glow lights up with the lamps,
 * sway (0..1) lets the wind move it, warp bends walls by that many metres. On mud, care (0..1) says how well the
 * wall is looked after: 0 is old and falling off, 1 freshly plastered.
 *
 * A shape with flat faces also gives `rim` for each corner: its place on the face from the middle, along u and v,
 * and half the size of the face, all in metres. The shader rounds and wears the edges with it.
 */
export class Batch {
  constructor() {
    this.v = 0;
    this.t = 0;
    this.room(4096, 8192);
  }

  room(v, t) {
    const grow = (Type, old, size) => {
      const a = new Type(size);
      if (old) a.set(old);
      return a;
    };
    this.capV = v;
    this.capT = t;
    this.pos = grow(Float32Array, this.pos, v * 3);
    this.nor = grow(Int8Array, this.nor, v * 4);
    this.uv = grow(Float32Array, this.uv, v * 2);
    this.tint = grow(Uint8Array, this.tint, v * 4);
    this.props = grow(Uint8Array, this.props, v * 4);
    this.rim = grow(Int16Array, this.rim, v * 4);
    this.idx = grow(Uint32Array, this.idx, t * 3);
  }

  add(shape, matrix, style) {
    const { p, n, uv, i } = shape,
      count = p.length / 3,
      tris = i.length / 3,
      V = this.v;
    if (V + count > this.capV || this.t + tris > this.capT) {
      this.room(Math.max(this.capV * 2, V + count), Math.max(this.capT * 2, this.t + tris));
    }
    const m = matrix.elements;
    // inverse transpose, without the scale factor (normals are normalised below)
    const a = m[5] * m[10] - m[6] * m[9],
      b = m[6] * m[8] - m[4] * m[10],
      c = m[4] * m[9] - m[5] * m[8];
    const d = m[2] * m[9] - m[1] * m[10],
      e = m[0] * m[10] - m[2] * m[8],
      f = m[1] * m[8] - m[0] * m[9];
    const g = m[1] * m[6] - m[2] * m[5],
      h = m[2] * m[4] - m[0] * m[6],
      k = m[0] * m[5] - m[1] * m[4];
    const layer = LAYERS[style.layer],
      scale = layer?.size ? 1 / layer.size : 1,
      [su, sv] = style.shift || [0, 0];
    const [r0, g0, b0] = tintOf(style.tint ?? 0xffffff),
      glow = clamp8(style.glow || 0),
      warp = style.warp || 0,
      sway = style.sway ?? 0;
    const L = style.layer ? LAYER_INDEX[style.layer] : 0,
      rough = clamp8((style.rough ?? 1) / 2);
    const metal = clamp8((layer?.mud ? style.care : style.metal) || 0); // mud is never metal, so its care travels in the same byte
    for (let q = 0; q < count; q++) {
      const x = p[q * 3],
        y = p[q * 3 + 1],
        z = p[q * 3 + 2],
        o = (V + q) * 3,
        w = (V + q) * 4;
      let X = m[0] * x + m[4] * y + m[8] * z + m[12],
        Y = m[1] * x + m[5] * y + m[9] * z + m[13],
        Z = m[2] * x + m[6] * y + m[10] * z + m[14];
      if (warp) {
        const s = 0.8,
          dx = noise3(X * s, Y * s, Z * s),
          dy = noise3(X * s + 31, Y * s, Z * s),
          dz = noise3(X * s, Y * s + 57, Z * s);
        X += dx * warp;
        Y += dy * warp * 0.7;
        Z += dz * warp;
      }
      this.pos[o] = X;
      this.pos[o + 1] = Y;
      this.pos[o + 2] = Z;
      const nx = n[q * 3],
        ny = n[q * 3 + 1],
        nz = n[q * 3 + 2];
      const NX = a * nx + d * ny + g * nz,
        NY = b * nx + e * ny + h * nz,
        NZ = c * nx + f * ny + k * nz,
        l = 127 / (Math.hypot(NX, NY, NZ) || 1);
      this.nor[w] = NX * l;
      this.nor[w + 1] = NY * l;
      this.nor[w + 2] = NZ * l;
      this.uv[(V + q) * 2] = uv[q * 2] * scale + su;
      this.uv[(V + q) * 2 + 1] = uv[q * 2 + 1] * scale + sv;
      this.tint[w] = clamp8(r0);
      this.tint[w + 1] = clamp8(g0);
      this.tint[w + 2] = clamp8(b0);
      this.tint[w + 3] = glow;
      this.props[w] = L;
      this.props[w + 1] = rough;
      this.props[w + 2] = metal;
      this.props[w + 3] = clamp8(typeof sway === 'function' ? sway(x, y, z) : sway);
    }
    if (shape.rim) {
      const pack = (x) => (Math.abs(x) < EDGE_RANGE ? Math.round((x / EDGE_RANGE) * 32767) : 0);
      this.rim.set(shape.rim.map(pack), V * 4);
    }
    for (let q = 0; q < i.length; q++) this.idx[this.t * 3 + q] = i[q] + V;
    this.v += count;
    this.t += tris;
  }

  /** plain: only what an outside material needs (position, normal, uv in metres). */
  geometry({ plain = false } = {}) {
    const g = new THREE.BufferGeometry(),
      v = this.v,
      att = (a, n, norm) => new THREE.BufferAttribute(a.slice(0, v * n), n, norm);
    g.setAttribute('position', att(this.pos, 3));
    g.setAttribute('uv', att(this.uv, 2));
    if (plain) {
      const normal = new Float32Array(v * 3);
      for (let q = 0; q < v; q++) for (let k = 0; k < 3; k++) normal[q * 3 + k] = this.nor[q * 4 + k] / 127;
      g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    } else {
      g.setAttribute('normal', att(this.nor, 4, true));
      g.setAttribute('tint', att(this.tint, 4, true));
      g.setAttribute('props', att(this.props, 4, true));
      g.setAttribute('rim', att(this.rim, 4, true));
    }
    g.setIndex(new THREE.BufferAttribute(this.idx.slice(0, this.t * 3), 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

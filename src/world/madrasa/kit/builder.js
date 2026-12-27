import * as THREE from 'three/webgpu';

/** One growing mesh: position, normal, uv and a baked shade value per vertex. */
class Sheet {
  constructor(owner) {
    this.owner = owner;
    this.shade = owner.shade;
    this.casters = [];
    this.data = new Float32Array(9 * 1024);
    this.count = 0;
    this.index = [];
  }

  /** ao: how open this spot is within its own niche; the zone's shade() adds the wider surroundings. */
  add(p, n, u, v, ao = 1) {
    if ((this.count + 1) * 9 > this.data.length) {
      const next = new Float32Array(this.data.length * 2);
      next.set(this.data);
      this.data = next;
    }
    this.data.set([p[0], p[1], p[2], n[0], n[1], n[2], u, v, ao * this.shade(p[0], p[1], p[2])], this.count * 9);
    return this.count++;
  }

  /** Winding follows the vertex normals, so callers never have to think about it. */
  tri(a, b, c) {
    const d = this.data,
      A = a * 9,
      B = b * 9,
      C = c * 9;
    const x1 = d[B] - d[A],
      y1 = d[B + 1] - d[A + 1],
      z1 = d[B + 2] - d[A + 2];
    const x2 = d[C] - d[A],
      y2 = d[C + 1] - d[A + 1],
      z2 = d[C + 2] - d[A + 2];
    const nx = y1 * z2 - z1 * y2,
      ny = z1 * x2 - x1 * z2,
      nz = x1 * y2 - y1 * x2;
    if (nx * nx + ny * ny + nz * nz < 1e-14) return;
    const s = nx * (d[A + 3] + d[B + 3] + d[C + 3]) + ny * (d[A + 4] + d[B + 4] + d[C + 4]) + nz * (d[A + 5] + d[B + 5] + d[C + 5]);
    if (s < 0) [b, c] = [c, b];
    this.index.push(a, b, c);
    if (this.owner.casting) this.casters.push(a, b, c);
  }
  quad(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  geometry() {
    const g = new THREE.BufferGeometry(),
      n = this.count,
      d = this.data;
    const pick = (at, size) => {
      const out = new Float32Array(n * size);
      for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[i * size + k] = d[i * 9 + at + k];
      return new THREE.BufferAttribute(out, size);
    };
    g.setAttribute('position', pick(0, 3));
    g.setAttribute('normal', pick(3, 3));
    g.setAttribute('uv', pick(6, 2));
    g.setAttribute('shade', pick(8, 1));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.index, 1) : new THREE.Uint16BufferAttribute(this.index, 1));
    return g;
  }
}

/** Collects one zone of the building, one sheet per material. */
export class Builder {
  constructor(name, shade = () => 1) {
    this.name = name;
    this.shade = shade;
    this.sheets = new Map();
    this.casting = true;
  }
  sheet(material) {
    if (!this.sheets.has(material)) this.sheets.set(material, new Sheet(this));
    return this.sheets.get(material);
  }
  /** Runs fn without adding its surfaces to the shadow mesh: for thin relief that would only cost time. */
  flat(fn) {
    const before = this.casting;
    this.casting = false;
    fn();
    this.casting = before;
  }

  /** Positions only, all materials together, so that a zone's shadow costs one draw. */
  shadowGeometry(skip = []) {
    const pos = [],
      index = [];
    for (const [name, s] of this.sheets) {
      if (skip.includes(name) || !s.casters.length) continue;
      const map = new Map();
      for (const i of s.casters) {
        if (!map.has(i)) {
          map.set(i, pos.length / 3);
          pos.push(s.data[i * 9], s.data[i * 9 + 1], s.data[i * 9 + 2]);
        }
        index.push(map.get(i));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(new THREE.Uint32BufferAttribute(index, 1));
    return g;
  }
}

/**
 * A wall's own axes: u to the viewer's right, v up, n toward the viewer.
 * Because u is always the viewer's right, writing is never mirrored.
 */
export class Frame {
  constructor(origin, facing) {
    this.o = origin;
    this.n = facing;
    this.u = [facing[2], 0, -facing[0]];
  }
  at(u, v, n = 0) {
    return [this.o[0] + this.u[0] * u + this.n[0] * n, this.o[1] + v, this.o[2] + this.u[2] * u + this.n[2] * n];
  }
  dir(u, v, n) {
    return [this.u[0] * u + this.n[0] * n, v, this.u[2] * u + this.n[2] * n];
  }
  /** The same axes moved along the wall, up, and out of it. */
  moved(u, v, n = 0) {
    return new Frame(this.at(u, v, n), this.n);
  }
}
export const EAST = [0, 0, 1],
  WEST = [0, 0, -1],
  NORTH = [1, 0, 0],
  SOUTH = [-1, 0, 0];

import * as THREE from 'three/webgpu';

/**
 * Collects many small shapes into one mesh. Every corner carries a colour and four free numbers
 * (`info`), which the material uses for stains, light in windows and so on.
 */
export class Builder {
  position = [];
  normal = [];
  uv = [];
  color = [];
  info = [];
  index = [];
  matrix = new THREE.Matrix4();
  tint = [1, 1, 1];

  get triangles() {
    return this.index.length / 3;
  }

  /** Places everything added next at (x, y, z), turned by `angle`. */
  place(x, y, z, angle = 0) {
    this.matrix.makeRotationY(angle).setPosition(x, y, z);
    return this;
  }

  vertex(p, n, uv, info) {
    const { matrix, tint } = this;
    A.set(p[0], p[1], p[2]).applyMatrix4(matrix);
    B.set(n[0], n[1], n[2]).transformDirection(matrix);
    this.position.push(A.x, A.y, A.z);
    this.normal.push(B.x, B.y, B.z);
    this.uv.push(uv[0], uv[1]);
    this.color.push(...tint);
    this.info.push(...info);
    return this.position.length / 3 - 1;
  }

  /** Corners run anticlockwise seen from the front. `uvs` is [u0, v0, u1, v1]; `infos` holds one set of four or a set per corner. */
  quad(a, b, c, d, uvs, infos = NONE) {
    C.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    D.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const n = C.cross(D).normalize().toArray();
    const [u0, v0, u1, v1] = uvs,
      each = Array.isArray(infos[0]);
    const i = (k) => (each ? infos[k] : infos);
    const s = this.vertex(a, n, [u0, v0], i(0));
    this.vertex(b, n, [u1, v0], i(1));
    this.vertex(c, n, [u1, v1], i(2));
    this.vertex(d, n, [u0, v1], i(3));
    this.index.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }

  /** Box from (x0,y0,z0) to (x1,y1,z1), without its underside. `face(u, v)` maps a side in metres to texture space. */
  box(x0, y0, z0, x1, y1, z1, { face = (w, h) => [0, 0, w, h], info = NONE, top = true, bottom = false } = {}) {
    const w = x1 - x0,
      h = y1 - y0,
      d = z1 - z0;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], face(w, h), info);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], face(w, h), info);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], face(d, h), info);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], face(d, h), info);
    if (top) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], face(w, d), info);
    if (bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], face(w, d), info);
  }

  /** Surface of revolution. `profile` is a list of [radius, y]; `ribs` pushes the surface in and out round the axis. */
  lathe(profile, segments, { ribs = 0, depth = 0, info = NONE, tile = 1 } = {}) {
    const start = this.position.length / 3,
      rows = profile.length,
      cols = segments + 1;
    let run = 0;
    profile.forEach(([r, y], j) => {
      const [r0, y0] = profile[Math.max(0, j - 1)],
        [r1, y1] = profile[Math.min(rows - 1, j + 1)];
      const slope = Math.hypot(r1 - r0, y1 - y0) || 1;
      if (j) run += Math.hypot(r - profile[j - 1][0], y - profile[j - 1][1]);
      for (let i = 0; i < cols; i++) {
        const a = (i / segments) * Math.PI * 2;
        const wave = ribs ? Math.abs(Math.cos((a * ribs) / 2)) : 1;
        const k = r * (1 - depth * (1 - wave));
        const lean = ribs ? -Math.sign(Math.cos((a * ribs) / 2)) * Math.sin((a * ribs) / 2) * (ribs / 2) * depth : 0;
        const nr = (y1 - y0) / slope,
          ny = -(r1 - r0) / slope;
        const n = [Math.cos(a) * nr + Math.sin(a) * lean * nr, ny, Math.sin(a) * nr - Math.cos(a) * lean * nr];
        const l = Math.hypot(...n) || 1;
        this.vertex(
          [Math.cos(a) * k, y, Math.sin(a) * k],
          n.map((v) => v / l),
          [((i / segments) * profile[0][0] * 6.28) / tile, run / tile],
          info,
        );
      }
    });
    for (let j = 0; j < rows - 1; j++)
      for (let i = 0; i < segments; i++) {
        const a = start + j * cols + i,
          b = a + 1,
          c = a + cols,
          d = c + 1;
        this.index.push(a, c, b, b, c, d);
      }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [
      ['position', 3],
      ['normal', 3],
      ['uv', 2],
      ['color', 3],
      ['info', 4],
    ]) {
      g.setAttribute(name, new THREE.Float32BufferAttribute(this[name], size));
    }
    g.setIndex(this.index);
    return g;
  }
}
const NONE = [0, 0, 0, 0];
const A = new THREE.Vector3(),
  B = new THREE.Vector3(),
  C = new THREE.Vector3(),
  D = new THREE.Vector3();

import * as THREE from 'three/webgpu';
import { Fn, attribute, mix, positionGeometry, positionPrevious, step, uv, vec3 } from 'three/tsl';

const SIDES = 6,
  PER = 7; // corners of the section, rings between two control points
const p = new THREE.Vector3(),
  t = new THREE.Vector3(),
  side = new THREE.Vector3(),
  up = new THREE.Vector3(),
  last = new THREE.Vector3();

/** Twisted ropes in one mesh. Move the points of `curves`, then call draw(). */
export class Cord {
  /** @param counts number of control points of each rope
   *  @param around sphere that always holds them */
  constructor(counts, radius, around) {
    this.radius = radius;
    this.curves = counts.map(
      (n) =>
        new THREE.CatmullRomCurve3(
          Array.from({ length: n }, () => new THREE.Vector3()),
          false,
          'centripetal',
        ),
    );
    this.rings = counts.map((n) => (n - 1) * PER + 1);
    const verts = this.rings.reduce((a, b) => a + b, 0) * (SIDES + 1),
      attr = () => new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.pos = attr();
    this.nor = attr();
    this.before = attr();
    this.uv = new THREE.BufferAttribute(new Float32Array(verts * 2), 2);
    const index = [];
    let v = 0;
    for (const rings of this.rings)
      for (let i = 0; i < rings; i++)
        for (let j = 0; j <= SIDES; j++, v++) {
          const w = v + SIDES + 1;
          if (i < rings - 1 && j < SIDES) index.push(v, v + 1, w, v + 1, w + 1, w);
        }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.pos);
    g.setAttribute('normal', this.nor);
    g.setAttribute('before', this.before);
    g.setAttribute('uv', this.uv);
    g.setIndex(index);
    g.boundingSphere = around;
    this.mesh = new THREE.Mesh(g, cordMaterial());
  }

  draw() {
    const V = this.pos.array,
      M = this.nor.array,
      U = this.uv.array,
      R = this.radius;
    this.before.array.set(V);
    let v = 0;
    this.curves.forEach((curve, k) => {
      let length = 0;
      side.set(1, 0, 0);
      for (let i = 0; i < this.rings[k]; i++) {
        const u = i / (this.rings[k] - 1);
        curve.getPoint(u, p);
        curve.getTangent(u, t);
        if (i) length += p.distanceTo(last);
        last.copy(p);
        side.addScaledVector(t, -side.dot(t)).normalize();
        up.crossVectors(t, side); // carried along, so the rope never twists
        for (let j = 0; j <= SIDES; j++, v++) {
          const a = (j / SIDES) * Math.PI * 2,
            c = Math.cos(a),
            d = Math.sin(a),
            o = v * 3;
          M[o] = side.x * c + up.x * d;
          M[o + 1] = side.y * c + up.y * d;
          M[o + 2] = side.z * c + up.z * d;
          V[o] = p.x + M[o] * R;
          V[o + 1] = p.y + M[o + 1] * R;
          V[o + 2] = p.z + M[o + 2] * R;
          if (!this.drawn) {
            U[v * 2] = j / SIDES;
            U[v * 2 + 1] = length / R;
          }
        }
      }
    });
    if (!this.drawn) this.before.array.set(V);
    this.drawn = true;
    this.pos.needsUpdate = this.nor.needsUpdate = this.before.needsUpdate = true;
  }
}

/** Three strands laid round each other, one of them madder red. */
function cordMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9 });
  const strand = uv().x.mul(3).add(uv().y.mul(0.21)),
    lay = strand.fract(),
    which = strand.div(3).fract();
  m.colorNode = mix(vec3(0.4, 0.29, 0.15), vec3(0.24, 0.045, 0.03), step(0.667, which)).mul(lay.sub(0.5).abs().mul(-1.5).add(1.1));
  // the corners are moved by hand, so the antialiasing must be told where they were a frame ago
  m.positionNode = Fn((builder) => {
    if (builder.needsPreviousData()) positionPrevious.assign(attribute('before', 'vec3'));
    return positionGeometry;
  })();
  return m;
}

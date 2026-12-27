import * as THREE from 'three/webgpu';
import { Cord } from './cord.js';

/**
 * The way through a closed left fist: over the forefinger, down the palm, out by the little finger.
 * Metres from the wrist, in hand space (see tools/camel/hand.py).
 */
const GRIP = [
  [-0.018, 0.033, 0.11],
  [-0.018, 0.0465, 0.086],
  [-0.019, 0.036, 0.066],
  [-0.019, 0.004, 0.0605],
  [-0.019, -0.034, 0.06],
  [-0.02, -0.062, 0.052],
];
/** The same way through the traveller's own, looser hand (src/explore/visitor), in that hand's space. */
const OWN_GRIP = [
  [-0.062, 0.066, 0.096],
  [-0.043, 0.049, 0.098],
  [-0.036, 0.024, 0.09],
  [-0.034, -0.004, 0.083],
  [-0.028, -0.03, 0.067],
  [-0.03, -0.06, 0.05],
];
const RING = [0.056, 1.845, 1.745]; // halter ring, left side, standing pose
const Y = new THREE.Vector3(0, 1, 0),
  p = new THREE.Vector3();

/** One slack cord: halter ring, left hand, a hanging loop, right hand, halter ring. */
export class Reins {
  constructor(sk) {
    this.sk = sk;
    this.cord = new Cord([2 * (4 + GRIP.length) + 1], 0.0055, new THREE.Sphere(new THREE.Vector3(0, 1.9, 0.9), 1.6));
    this.mesh = this.cord.mesh;
    this.grips = [1, -1].map((s) => this.grip(s));
  }

  /** The grip for one hand, as points of the standing pose. */
  grip(s) {
    const { rest } = this.sk,
      wrist = rest[s > 0 ? 'handL' : 'handR'],
      elbow = rest[s > 0 ? 'foreL' : 'foreR'];
    const z = wrist.clone().sub(elbow).normalize(),
      x = new THREE.Vector3().crossVectors(Y, z).normalize();
    const y = new THREE.Vector3().crossVectors(z, x);
    return GRIP.map(([a, b, c]) =>
      wrist
        .clone()
        .addScaledVector(x, a * s)
        .addScaledVector(y, b)
        .addScaledVector(z, c),
    );
  }

  /**
   * k: 0 in the saddle view, where the hands are held high, to 1 in the view from behind.
   * holds: the traveller's own hands when they are the ones seen, otherwise null.
   */
  update(k, turn, holds = null) {
    const { sk } = this,
      P = this.cord.curves[0].points,
      end = P.length - 1,
      n = GRIP.length;
    [1, -1].forEach((s, i) => {
      const at = (j) => P[i ? end - j : j],
        hand = i ? 'handR' : 'handL',
        slack = 0.07 + 0.03 * k - turn * s * 0.04;
      sk.carry('head', p.fromArray(RING).setX(RING[0] * s), at(0));
      const own = holds?.[i ? 'R' : 'L'];
      for (let j = 0; j < n; j++) {
        if (own)
          at(4 + j)
            .fromArray(OWN_GRIP[j])
            .multiply(p.set(s, 1, 1))
            .applyQuaternion(own.turn)
            .add(own.at);
        else sk.carry(hand, this.grips[i][j], at(4 + j));
      }
      // a shallow belly in front of the neck; from low hands it first passes beside the hump
      for (const [j, f, drop] of [
        [1, 0.27, 0.9],
        [2, 0.55, 1],
        [3, 0.83, 0.55],
      ]) {
        const q = at(j).lerpVectors(at(0), at(4), f);
        q.y -= slack * drop;
        q.x += s * (0.045 + 0.11 * k * f);
      }
    });
    // the spare loop between the hands
    const mid = P[4 + n].lerpVectors(P[3 + n], P[end - 3 - n], 0.5);
    mid.y -= 0.09;
    mid.z += 0.015;
    this.cord.draw();
  }
}

/**
 * Finger positions in degrees beyond the hand's relaxed shape: [knuckle, middle joint, last joint].
 * spread opens the fingers, across swings the thumb over the palm.
 */
const all = (bend) => ({ index: bend, middle: bend, ring: bend, little: bend });

export const FINGERS = {
  loose: { ...all([10, 12, 6]), thumb: [4, 8, 4], across: 6, spread: -1 },
  flat: { ...all([-12, -15, -9]), thumb: [-4, -4, 0], across: -4, spread: 1 },
  soft: { index: [-4, -4, -3], middle: [-1, -3, -3], ring: [1, -2, -2], little: [2, -1, 0], thumb: [0, 2, 2], across: 0, spread: 1 },
  cradle: { index: [2, 14, 10], middle: [4, 17, 12], ring: [7, 18, 12], little: [8, 16, 10], thumb: [-4, 4, 6], across: -14, spread: 3 },
  pinch: { index: [42, 38, 16], middle: [26, 30, 14], ring: [18, 26, 12], little: [10, 20, 10], thumb: [6, 12, 12], across: 34, spread: 0 },
  point: {
    index: [-8, -12, -8],
    middle: [62, 74, 40],
    ring: [66, 78, 42],
    little: [66, 76, 40],
    thumb: [14, 26, 20],
    across: 36,
    spread: 0,
  },
  grip: { index: [58, 66, 34], middle: [60, 70, 36], ring: [62, 70, 36], little: [62, 66, 34], thumb: [12, 26, 22], across: 42, spread: 0 },
  rein: { index: [54, 66, 34], middle: [58, 70, 38], ring: [62, 72, 38], little: [64, 68, 36], thumb: [6, 16, 26], across: 10, spread: -1 },
  edge: { index: [46, 62, 34], middle: [50, 64, 36], ring: [54, 64, 36], little: [58, 60, 34], thumb: [10, 14, 16], across: 26, spread: 1 },
  rim: { ...all([30, 26, 14]), thumb: [6, 10, 8], across: 16, spread: 2 },
};

/**
 * Where a hand is. space 'eye': seen from the eyes, +x left, +y up, +z ahead. space 'body': the same axes, from the ground under you.
 * space 'grip': point and turn are set in the world every frame.
 * at: the wrist. turn: pitch, yaw and roll of a hand that points ahead with its thumb up. Written for the left hand.
 */
export const HOLDS = {
  hang: { space: 'body', at: [0.255, 0.815, 0.045], turn: [84, 0, 14], fingers: 'loose' },
  climb: { space: 'eye', at: [0.2, -0.05, 0.36], turn: [-48, -8, 0], fingers: 'grip' },
  rung: { space: 'eye', at: [0.2, -0.27, 0.38], turn: [-38, -8, 0], fingers: 'grip' },
  carry: { space: 'eye', at: [0.115, -0.285, 0.285], turn: [-14, -34, -82], fingers: 'cradle' },
  steady: { space: 'eye', at: [0.155, -0.215, 0.315], turn: [-22, -38, -38], fingers: 'rim' },
  lift: { space: 'eye', at: [0.1, -0.205, 0.245], turn: [-34, -52, -26], fingers: 'pinch' },
  lap: { space: 'body', at: [0.15, 1.085, 0.235], turn: [4, -14, 84], fingers: 'soft' },
  whistle: { space: 'eye', at: [0.085, -0.215, 0.19], turn: [-62, -30, -14], fingers: 'pinch' },
};

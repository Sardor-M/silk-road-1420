import { C, INK, rnd, shape, stroke } from '../brush.js';

/** Rocks in the manner of the Herat painters: a cluster of leaning, blunt fingers of stone in one colour. */
export function crag(x, y, w, h, color, lean = 0.2) {
  let s = '';
  const finger = (fx, fw, fh, l, tint) => {
    const a = fx - fw / 2,
      b = fx + fw / 2,
      tx = fx + l * fh * 0.45,
      t = y - fh,
      r = fw * 0.3;
    // straight broken flanks, a knobbly shoulder and a blunt top
    s += shape(
      `M${a} ${y}L${a + (tx - fx) * 0.3 - 2} ${y - fh * 0.42}L${a + (tx - fx) * 0.42 + 4} ${y - fh * 0.5}L${tx - r} ${
        t + r * 0.9
      }Q${tx - r * 0.7} ${t - 2} ${tx + r * 0.2} ${t}Q${tx + r * 1.1} ${t + 3} ${tx + r} ${t + r}L${b + (tx - fx) * 0.5 - 5} ${
        y - fh * 0.56
      }L${b + (tx - fx) * 0.36 + 2} ${y - fh * 0.48}L${b} ${y}Z`,
      color,
      { line: 1.4 },
    );
    if (tint) {
      s += shape(
        `M${tx + r * 0.25} ${t + 2}Q${tx + r} ${t + 4} ${tx + r * 0.95} ${t + r}L${b + (tx - fx) * 0.5 - 5.5} ${y - fh * 0.56}L${
          b - 1
        } ${y - 1}H${fx + fw * 0.14}L${fx + (tx - fx) * 0.5 + fw * 0.08} ${y - fh * 0.5}Z`,
        INK,
        { line: 0, more: 'opacity=".17"' },
      );
    }
    s += stroke(
      `M${a + fw * 0.2} ${y - fh * 0.12}L${a + fw * 0.24 + (tx - fx) * 0.34} ${y - fh * 0.4}M${tx - r * 0.45} ${t + r * 1.3}L${
        tx - r * 0.7 - (tx - fx) * 0.12
      } ${t + fh * 0.3}`,
      C.white,
      1.5,
      'opacity=".6"',
    );
  };
  const back = [
      [-0.22, 0.34, 0.8],
      [0.2, 0.34, 0.72],
      [0.02, 0.36, 1],
    ],
    front = [
      [-0.36, 0.3, 0.46],
      [0.36, 0.3, 0.42],
      [-0.1, 0.32, 0.56],
      [0.16, 0.3, 0.38],
    ];
  for (const [fx, fw, fh] of [...back, ...front]) {
    finger(x + fx * w, fw * w * rnd(0.94, 1.1), fh * h * rnd(0.9, 1.06), lean * 0.45 + rnd(-0.12, 0.12), true);
  }
  return s;
}

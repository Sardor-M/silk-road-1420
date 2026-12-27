import { BONE, shade } from './colours.js';

/** A camel that never reached the water: spine, half-buried ribs, skull and scattered legs. */
export function bones(b, r, heightAt, p, angle, whole, block) {
  const y = heightAt(p.x, p.z);
  block(p.x, p.z, 0.9);
  const tone = () => {
    b.tint = shade(r, BONE, 0.82, 1.08);
  };
  b.place(p.x, y, p.z, angle);
  const arch = (k) => 0.16 + 0.26 * Math.sin(k * 3.1) ** 0.8,
    along = (k) => -1.0 + 2.0 * k;
  for (let i = 0; i < 17; i++) {
    const k = i / 16;
    tone();
    b.blob(along(k), arch(k), 0.05 * Math.sin(k * 5), 0.052, 0.045, 0.06, { rough: 0.1, seed: i });
    b.tube(
      [
        [along(k), arch(k) + 0.02, 0, 0.022],
        [along(k) - 0.05, arch(k) + 0.13 + 0.05 * Math.sin(k * 3), 0, 0.01],
      ],
      4,
      { flat: 0.6 },
    );
  }
  for (let i = 0; i < 11; i++)
    for (const s of [1, -1]) {
      if (r() > whole + 0.25) continue;
      const k = 0.3 + i * 0.047,
        x = along(k),
        h = arch(k),
        reach = (0.4 + 0.12 * Math.sin((i / 10) * 3)) * (r() < 0.16 ? 0.55 : 1);
      tone();
      b.tube(
        [
          [x, h - 0.01, s * 0.05, 0.017],
          [x - 0.03, h + 0.07, s * reach * 0.62, 0.019],
          [x - 0.07, h - 0.1, s * reach * 1.02, 0.016],
          [x - 0.1, h - 0.36, s * reach * 0.98, 0.011],
        ],
        6,
        { flat: 0.55 },
      );
    }
  // neck
  for (let i = 0; i < 7; i++) {
    tone();
    b.blob(1.1 + i * 0.12, 0.12 - 0.012 * i, 0.16 * Math.sin(i * 0.55), 0.068, 0.045, 0.055, { rough: 0.12, seed: 40 + i });
  }
  tone();
  const ahead = [p.x + Math.cos(angle) * 2.12 + Math.sin(angle) * 0.1, p.z - Math.sin(angle) * 2.12 + Math.cos(angle) * 0.1];
  b.place(ahead[0], y, ahead[1], angle);
  skull(b);
  b.place(p.x, y, p.z, angle);
  tone();
  b.blob(-1.05, 0.13, 0, 0.17, 0.09, 0.22, { rough: 0.35, seed: 8 });
  for (const [x, z, a, l] of [
    [-1.15, 0.75, 0.6, 0.46],
    [-0.5, 1.02, 1.9, 0.42],
    [0.95, -0.85, -0.5, 0.44],
    [1.4, 0.95, 2.4, 0.38],
    [-1.5, -0.6, 1.1, 0.4],
  ]) {
    tone();
    const c = Math.cos(a) * l * 0.5,
      d = Math.sin(a) * l * 0.5;
    b.tube(
      [
        [x - c, 0.035, z - d, 0.03],
        [x, 0.03, z, 0.018],
        [x + c, 0.035, z + d, 0.028],
      ],
      7,
    );
    b.blob(x - c, 0.035, z - d, 0.042, 0.036, 0.044, { rough: 0.2, seed: 5 });
    b.blob(x + c, 0.035, z + d, 0.04, 0.034, 0.042, { rough: 0.2, seed: 6 });
  }
}

/** A camel's skull looking along +x, its jaw fallen beside it. The current tint is the bone's. */
export function skull(b) {
  b.blob(0, 0.13, 0, 0.15, 0.105, 0.1, { rough: 0.05, seed: 3, fine: true });
  b.tube(
    [
      [0.06, 0.13, 0, 0.085],
      [0.26, 0.095, 0.02, 0.055],
      [0.42, 0.07, 0.03, 0.036],
    ],
    9,
    { flat: 0.8 },
  );
  b.tube(
    [
      [-0.02, 0.03, 0.24, 0.03],
      [0.2, 0.025, 0.26, 0.024],
      [0.4, 0.03, 0.3, 0.016],
    ],
    6,
    { flat: 0.6 },
  );
  b.tint = [0.09, 0.06, 0.04];
  for (const s of [1, -1]) b.blob(0.07, 0.16, s * 0.083, 0.036, 0.03, 0.014, { seed: 9 });
}

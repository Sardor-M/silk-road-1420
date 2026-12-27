import { ball, sheet, tube } from '../../../../world/bazaar/kit/shapes.js';
import { bowl, bread, cauldron, ewer, jar, melon, sack } from '../../../../world/bazaar/goods/pieces.js';
import { STYLES } from '../../../../surfaces/styles.js';
import { random } from '../../../../world/landscape/noise.js';

/** A cloth on the ground with a morning meal; saddlebags; and the ashes of a small fire. */
export function buildRest(k) {
  const floor = k.f.point(0, 0, 0).y;
  const spread = (w, d, y, wave) =>
    sheet(
      (u, v) => {
        const x = (u - 0.5) * w,
          z = (v - 0.5) * d,
          { x: a, z: b } = k.f.point(x, 0, z);
        return [x, k.site.heightAt(a, b) - floor + y + wave * (Math.sin(u * 11 + v * 5) + Math.sin(v * 13)), z];
      },
      16,
      12,
      w,
      d,
    );
  k.cloth(spread(2.5, 1.9, 0.022, 0.006), { ...STYLES.felt, tint: 0xa88e70 });
  k.cloth(spread(1.15, 0.85, 0.042, 0.003), { layer: 'stripes', tint: 0xe8dcc4 });
  bread(k, -0.28, 0.05, 0.1, { r: 0.13 });
  bread(k, -0.16, 0.078, 0.05, { r: 0.13, tilt: 0.12 });
  bowl(k, 0.12, 0.048, -0.18, { r: 0.1, h: 0.055, what: 'coriander', peak: 0.3 });
  ewer(k, 0.42, 0.045, -0.12, { h: 0.27 });
  melon(k, -0.95, 0.03, -0.55, { r: 0.12 });
  sack(k, 1.0, 0.02, 0.72, { r: 0.24, h: 0.4 });
  saddlebag(k, -1.45, 0.02, 0.35, 1.3);

  const fire = k.within(2.2, 0, -0.9);
  const r = random(5);
  fire.detail(ball(0.27, 0.01, 18, 5, { wobble: 0.3, seed: 3 }), { layer: 'powder', tint: 0x74614c }, 0, -0.008, 0);
  fire.detail(ball(0.13, 0.02, 12, 5, { wobble: 0.4, seed: 9 }), { layer: 'powder', tint: 0xb09c84 }, 0.05, -0.004, -0.04);
  for (let i = 0; i < 11; i++) {
    const a = r() * 7,
      d = r.range(0.03, 0.2),
      turn = r() * 7,
      half = r.range(0.03, 0.1),
      thick = r.range(0.009, 0.019);
    const end = (side, y) => [Math.cos(a) * d + Math.cos(turn) * half * side, y, Math.sin(a) * d + Math.sin(turn) * half * side];
    const charred = tube([end(-1, 0.022), end(0.1, 0.034), end(1, 0.026)], (along) => thick * (1 - 1.6 * (along - 0.5) ** 2), 7);
    fire.detail(charred, { layer: 'log', tint: r() < 0.7 ? 0x1c1816 : 0x5a5048 });
  }
  cauldron(k, 2.75, 0, -0.25, { r: 0.19, h: 0.34 });
  jar(k, 1.55, 0, -1.05, { h: 0.5, kind: 0 });
  k.collideCircle(2.2, -0.9, 0.4);
  k.collideCircle(2.75, -0.25, 0.25);
}

/** Two woven bags joined by a band, as they come off a camel. */
function saddlebag(k, x, y, z, turn) {
  const b = k.within(x, y, z, turn);
  for (const s of [-1, 1]) {
    b.cloth(
      sheet(
        (u, v) => {
          const a = u * Math.PI * 2,
            fat = Math.sin(Math.min(1, v * 1.15) * Math.PI) ** 0.6;
          return [s * 0.34 + Math.cos(a) * 0.25 * fat, 0.12 + Math.sin(a) * 0.12 * fat, (v - 0.5) * 0.52];
        },
        18,
        9,
        1,
        0.52,
      ),
      { layer: 'carpetA', tint: 0xf0dcc8 },
    );
  }
  b.cloth(
    sheet((u, v) => [(u - 0.5) * 0.4, 0.2 + 0.02 * Math.sin(u * 8), (v - 0.5) * 0.46], 6, 4, 0.4, 0.46),
    { layer: 'carpetA', tint: 0xf0dcc8 },
  );
}

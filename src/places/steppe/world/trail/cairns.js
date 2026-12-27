import { WIND } from '../air.js';
import { roadPoint, ROAD_LENGTH } from '../plan.js';
import { RAGS, STONE, WOOD, shade } from './colours.js';

/** Metres along the road of every heap: far apart at first, close together where the storm will be. */
function places() {
  const list = [];
  for (let s = 34; s < 318; s += 56) list.push(s);
  for (let s = 352; s < ROAD_LENGTH + 40; s += 13) list.push(s);
  return list;
}

/** Heaps of flat stones on both sides of the track. Every third holds a pole with rags. */
export function trackStones(b, r, heightAt, block) {
  places().forEach((along, i) => {
    const { x, z } = roadPoint(along, (i % 2 ? 1 : -1) * r.range(3.3, 4.1)),
      at = { x, y: heightAt(x, z), z };
    block(x, z, 0.45);
    heap(b, r, at, { wide: r.range(0.34, 0.46), layers: 4 + Math.floor(r() * 4), seed: i * 9 });
    if (i % 3 === 0) flagPole(b, r, at);
  });
}

/** Broken stones: a ring at the foot, flat ones piled up inside it, and small ones that rolled away. Returns its height. */
export function heap(b, r, { x, y, z }, { wide, layers, seed }) {
  const stone = (px, py, pz, w, h, d, more) => {
    b.tint = shade(r, r.pick(STONE), 0.8, 1.15);
    b.place(px, py, pz, r() * 6.3);
    b.blob(0, 0, 0, w, h, d, { rough: 0.33, flats: true, ...more });
  };
  const tilt = (by) => [r.range(-by, by), 0, r.range(-by, by)];
  const foot = Math.round((5 + r() * 3) * (wide / 0.4)),
    turn = r() * 6.3;
  for (let k = 0; k < foot; k++) {
    const a = turn + (k / foot) * 6.283,
      w = r.range(0.17, 0.27),
      out = wide * 0.8;
    stone(x + Math.cos(a) * out, y + w * 0.3, z + Math.sin(a) * out, w, w * r.range(0.5, 0.75), w * r.range(0.65, 0.95), {
      seed: seed + k,
      tilt: tilt(0.3),
    });
  }
  let top = -0.08;
  for (let k = 0; k < layers; k++) {
    const w = wide * (1 - (k / layers) * 0.6) * r.range(0.82, 1.12),
      h = r.range(0.065, 0.15);
    stone(x + r.range(-0.08, 0.08), y + top + h, z + r.range(-0.08, 0.08), w, h * 1.25, w * r.range(0.6, 0.95), {
      seed: seed + 20 + k,
      tilt: tilt(0.2),
    });
    top += h * 1.66;
  }
  for (let k = 0; k < 9; k++) {
    const a = r() * 6.3,
      out = wide + r.range(0.05, 0.6),
      w = r.range(0.05, 0.16);
    stone(x + Math.cos(a) * out, y + w * 0.25, z + Math.sin(a) * out, w, w * 0.6, w * 0.8, { seed: seed + k * 31 });
  }
  return y + top;
}

function flagPole(b, r, { x, y, z }) {
  const tall = r.range(1.9, 2.5),
    lean = r.range(-0.12, 0.12);
  b.tint = WOOD.map((c) => c * 1.3);
  b.place(x, y, z, r() * 6.3);
  b.tube(
    [
      [0, 0, 0, 0.032],
      [lean * 0.4, tall * 0.5, 0.03, 0.027],
      [lean, tall, 0, 0.018],
    ],
    6,
  );
  // strips of one cloth, so that no pole looks like a flag
  const cloth = r.pick(RAGS);
  let hang = 0.08;
  for (let k = 0; k < 4; k++) {
    const wide = r.range(0.05, 0.12);
    rag(b, x, y + tall - hang, z, r.range(0.22, 0.7), wide, shade(r, cloth, 0.7, 1.15));
    hang += wide * 2 + r.range(0.03, 0.12);
  }
}

/** A strip of torn cloth that streams down the wind. info: sway, then 1 for cloth. */
function rag(b, x, y, z, length, width, color) {
  const N = 6,
    dir = WIND.toArray();
  b.tint = color;
  b.matrix.identity();
  for (let i = 0; i < N; i++) {
    const at = (k, e) => {
      const d = (k / N) * length;
      return [x + dir[0] * d, y - (k / N) ** 1.6 * 0.1 + e * width * (0.5 - 0.12 * Math.sin(k * 2.1)), z + dir[1] * d];
    };
    b.quad(
      at(i, -1),
      at(i + 1, -1),
      at(i + 1, 1),
      at(i, 1),
      [0, 0, 1, 1],
      [
        [i / N, 1, 0, 0],
        [(i + 1) / N, 1, 0, 0],
        [(i + 1) / N, 1, 0, 0],
        [i / N, 1, 0, 0],
      ],
    );
  }
}

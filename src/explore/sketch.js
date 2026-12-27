const SIZE = 200;
const INK = [30, 42, 84],
  PAPER = [236, 226, 203];

/** Turns pixels into an ink wash on paper: soft tones, and lines where the brightness jumps. */
function draw({ data }) {
  const light = new Float32Array(SIZE * SIZE);
  let low = 255,
    high = 0;
  for (let i = 0; i < light.length; i++) {
    light[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11;
    low = Math.min(low, light[i]);
    high = Math.max(high, light[i]);
  }
  const range = Math.max(30, high - low);
  for (let i = 0; i < light.length; i++) {
    const x = i % SIZE,
      right = x < SIZE - 1 ? light[i + 1] : light[i],
      below = light[i + SIZE] ?? light[i];
    const line = Math.min(1, (Math.hypot(right - light[i], below - light[i]) / range) * 5);
    const edge = Math.min(x, SIZE - 1 - x, Math.floor(i / SIZE), SIZE - 1 - Math.floor(i / SIZE)) / 26;
    const tone = Math.sqrt((light[i] - low) / range),
      ink = Math.min(1, (1 - tone) * 0.72 + line * 0.55) * Math.min(1, edge);
    for (let c = 0; c < 3; c++) data[i * 4 + c] = PAPER[c] + (INK[c] - PAPER[c]) * ink;
  }
}

/** A small drawing of what is on screen around a point, as a data URL. Call it from a frame's update. */
export function sketch(renderer, { x, y }, share = 0.5) {
  // the canvas can only be read between drawing it and showing it, which is when microtasks run
  return Promise.resolve()
    .then(() => {
      const source = renderer.domElement,
        side = Math.min(source.width, source.height) * share;
      const clamp = (v, max) => Math.max(0, Math.min(max, v));
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SIZE;
      const g = canvas.getContext('2d', { willReadFrequently: true });
      const left = clamp(x * source.width - side / 2, source.width - side),
        top = clamp(y * source.height - side / 2, source.height - side);
      g.drawImage(source, left, top, side, side, 0, 0, SIZE, SIZE);
      const picture = g.getImageData(0, 0, SIZE, SIZE);
      draw(picture);
      g.putImageData(picture, 0, 0);
      const small = canvas.toDataURL('image/webp', 0.6);
      // a browser that cannot write WebP gives a PNG instead, several times as large
      return small.startsWith('data:image/webp') ? small : canvas.toDataURL('image/jpeg', 0.6);
    })
    .catch(() => null);
}

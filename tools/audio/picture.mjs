import sharp from 'sharp';
import { spectrum } from './measure.mjs';

const HIGH = 160,
  SIZE = 2048,
  LOWEST = 40,
  HIGHEST = 14000,
  FLOOR = -90;

/** Time to the right, pitch upwards in octaves from 40 Hz to 14 kHz, loudness as brightness. A line marks every 1 kHz decade. */
export async function drawSpectrogram(channels, rate, file, { wide = 700 } = {}) {
  const x = channels[0].map((v, i) => channels.reduce((sum, c) => sum + c[i], 0) / channels.length);
  const data = Buffer.alloc(wide * HIGH * 3),
    hz = rate / SIZE;
  for (let px = 0; px < wide; px++) {
    const power = spectrum(x, Math.floor((px / wide) * Math.max(0, x.length - SIZE)), SIZE);
    for (let py = 0; py < HIGH; py++) {
      const f = LOWEST * (HIGHEST / LOWEST) ** ((HIGH - 1 - py) / HIGH),
        bin = Math.min(power.length - 1, Math.round(f / hz));
      const level = 10 * Math.log10(power[bin] / (SIZE * SIZE * 0.06) + 1e-12),
        k = Math.min(1, Math.max(0, 1 - level / FLOOR));
      const at = (py * wide + px) * 3;
      data[at] = 255 * Math.min(1, k * 1.7) * k;
      data[at + 1] = 255 * k * k;
      data[at + 2] = 90 * Math.sin(Math.PI * k) + 200 * k ** 4;
    }
  }
  await sharp(data, { raw: { width: wide, height: HIGH, channels: 3 } })
    .png()
    .toFile(file);
}

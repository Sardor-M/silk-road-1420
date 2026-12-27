/** Numbers that stand in for ears: how loud a sound is, where its energy lies, and whether it clicks. */

const db = (v) => 20 * Math.log10(Math.max(v, 1e-6));

/** One biquad stage, the way the loudness standard writes it. */
function biquad(x, [b0, b1, b2, a1, a2]) {
  const out = new Float32Array(x.length);
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}
/** The two filters of ITU-R BS.1770, worked out for any sample rate. */
function weighted(x, rate) {
  const stage = (f, q, make) => {
    const k = Math.tan((Math.PI * f) / rate),
      a0 = 1 + k / q + k * k;
    return [...make(k, q, a0), (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0];
  };
  const high = 10 ** (3.999843853973347 / 20),
    middle = high ** 0.4996667741545416;
  const shelf = stage(1681.974450955533, 0.7071752369554196, (k, q, a0) => [
    (high + (middle * k) / q + k * k) / a0,
    (2 * (k * k - high)) / a0,
    (high - (middle * k) / q + k * k) / a0,
  ]);
  const pass = stage(38.13547087602444, 0.5003270373238773, () => [1, -2, 1]);
  return biquad(biquad(x, shelf), pass);
}

/** Loudness in LUFS of every 0.4 s, a tenth of a second apart. channels: one or two arrays. */
export function loudness(channels, rate) {
  const parts = channels.map((x) => weighted(x, rate)),
    size = Math.round(rate * 0.4),
    hop = Math.round(rate * 0.1),
    out = [];
  for (let at = 0; at + size <= parts[0].length; at += hop) {
    let sum = 0;
    for (const part of parts) for (let i = at; i < at + size; i++) sum += part[i] * part[i];
    out.push(-0.691 + 10 * Math.log10(Math.max(sum / size, 1e-9)));
  }
  return out;
}
/** Average loudness of a whole recording without its silences. */
export function average(blocks) {
  const mean = (list) => 10 * Math.log10(list.reduce((sum, v) => sum + 10 ** (v / 10), 0) / (list.length || 1));
  const loud = blocks.filter((v) => v > -70),
    gate = mean(loud) - 10;
  return loud.length ? mean(loud.filter((v) => v > gate)) : -Infinity;
}

/** Power per frequency of one window, by the usual fast Fourier transform. size is a power of two. */
export function spectrum(x, from, size) {
  const re = new Float64Array(size),
    im = new Float64Array(size);
  const bits = Math.log2(size);
  for (let i = 0; i < size; i++) {
    let j = 0;
    for (let b = 0; b < bits; b++) j |= ((i >> b) & 1) << (bits - 1 - b);
    re[j] = (x[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  }
  for (let half = 1; half < size; half *= 2) {
    for (let k = 0; k < half; k++) {
      const wr = Math.cos((-Math.PI * k) / half),
        wi = Math.sin((-Math.PI * k) / half);
      for (let i = k; i < size; i += half * 2) {
        const j = i + half,
          tr = re[j] * wr - im[j] * wi,
          ti = re[j] * wi + im[j] * wr;
        re[j] = re[i] - tr;
        im[j] = im[i] - ti;
        re[i] += tr;
        im[i] += ti;
      }
    }
  }
  return Float64Array.from({ length: size / 2 }, (_, i) => re[i] ** 2 + im[i] ** 2);
}

/**
 * peak and rms in dB, bright: the frequency below which 85 percent of the energy lies, harsh: share of the energy between 2.5 and
 * 5 kHz, dc: a constant offset, click: the largest step between two samples at the ends, seam: the same where a loop closes,
 * compared with the steps inside.
 */
export function describe(x, rate) {
  let top = 0,
    sum = 0,
    offset = 0,
    steps = 0;
  for (let i = 0; i < x.length; i++) {
    top = Math.max(top, Math.abs(x[i]));
    sum += x[i] * x[i];
    offset += x[i];
    if (i) steps += (x[i] - x[i - 1]) ** 2;
  }
  const size = 2048,
    power = new Float64Array(size / 2);
  for (let at = 0; at < Math.max(1, x.length - size); at += size)
    spectrum(x, at, size).forEach((v, i) => {
      power[i] += v;
    });
  const all = power.reduce((a, b) => a + b, 0),
    hz = rate / size;
  let run = 0;
  const bright = power.findIndex((v) => (run += v) > all * 0.85) * hz;
  const harsh = power.reduce((s, v, i) => (i * hz > 2500 && i * hz < 5000 ? s + v : s), 0) / all;
  const usual = Math.sqrt(steps / x.length) || 1e-9;
  return {
    seconds: x.length / rate,
    peak: db(top),
    rms: db(Math.sqrt(sum / x.length)),
    bright,
    harsh,
    dc: Math.abs(offset / x.length),
    click: Math.max(Math.abs(x[0]), Math.abs(x.at(-1))),
    seam: Math.abs(x[0] - x.at(-1)) / usual,
  };
}

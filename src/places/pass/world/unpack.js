import { downloadZipped } from '../../../core/download.js';

/** Reads the files made by tools/pass/pack.py. */
export async function loadPack(url) {
  const data = await downloadZipped(url);
  const size = new Uint32Array(data, 0, 1)[0],
    info = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)));
  const raw = (name) => {
    const [type, at, count] = info.arrays[name];
    return new Uint8Array(data, 4 + size + at, count * Number(type.at(-1)));
  };
  return { info, raw };
}

/** 16-bit numbers counted from the middle of their range and kept as zigzag differences: all low bytes, then all high bytes. */
export function numbers(bytes, out, scale = 1, shift = 0) {
  const n = bytes.length / 2,
    count = n;
  for (let i = 0, v = 32768; i < count; i++) {
    const z = bytes[i] | (bytes[n + i] << 8);
    v += (z >>> 1) ^ -(z & 1);
    out[i] = v * scale + shift;
  }
  return out;
}

/** Bytes kept as differences that wrap round. */
export function bytes(raw) {
  const out = new Uint8Array(raw.length);
  for (let i = 0, v = 0; i < raw.length; i++) out[i] = v = (v + raw[i]) & 255;
  return out;
}

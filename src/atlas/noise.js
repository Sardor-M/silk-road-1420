import * as THREE from 'three/webgpu';

/** Seamless noise: red is puffy for the shape of clouds, green is finer, blue is broad and smooth for the weather. */
export function noiseTexture(size = 512) {
  const table = new Float32Array(131072);
  let seed = 1420;
  for (let i = 0; i < table.length; i += 2) {
    seed = (seed * 16807) % 2147483647;
    const turn = ((seed & 65535) / 65536) * 2 * Math.PI;
    table[i] = Math.cos(turn);
    table[i + 1] = Math.sin(turn);
  }
  /** Slopes at the corners rather than values, or the grid would show as woven streaks. */
  const corner = (ix, iy, dx, dy, period, layer) => {
    const i = (((iy % period) * 251 + (ix % period) + layer * 7919) & 65535) * 2;
    return table[i] * dx + table[i + 1] * dy;
  };
  const value = (u, v, period, layer) => {
    const x = u * period,
      y = v * period,
      ix = Math.floor(x),
      iy = Math.floor(y),
      dx = x - ix,
      dy = y - iy;
    const a = dx * dx * dx * (dx * (dx * 6 - 15) + 10),
      b = dy * dy * dy * (dy * (dy * 6 - 15) + 10);
    const top = corner(ix, iy, dx, dy, period, layer) * (1 - a) + corner(ix + 1, iy, dx - 1, dy, period, layer) * a;
    const bottom = corner(ix, iy + 1, dx, dy - 1, period, layer) * (1 - a) + corner(ix + 1, iy + 1, dx - 1, dy - 1, period, layer) * a;
    return Math.min(1, Math.max(0, 0.5 + (top * (1 - b) + bottom * b) * 0.85));
  };
  const layered = (u, v, period, octaves, layer, billow) => {
    let sum = 0,
      weight = 0.5,
      total = 0;
    for (let i = 0; i < octaves; i++) {
      const n = value(u, v, period, layer + i);
      sum += (billow ? Math.min(1, Math.abs(n * 2 - 1) * 0.9 + 0.28) : n) * weight;
      total += weight;
      weight *= 0.52;
      period *= 2;
    }
    return sum / total;
  };
  const data = new Uint8Array(size * size * 4);
  for (let y = 0, o = 0; y < size; y++) {
    for (let x = 0; x < size; x++, o += 4) {
      const u = x / size,
        v = y / size;
      data[o] = 255 * (layered(u, v, 5, 6, 0, true) * 0.55 + layered(u, v, 4, 6, 11, false) * 0.45);
      data[o + 1] = 255 * layered(u, v, 13, 5, 23, true);
      data[o + 2] = 255 * layered(u, v, 3, 3, 37, false);
      data[o + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  Object.assign(texture, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    anisotropy: 4,
    needsUpdate: true,
  });
  return texture;
}

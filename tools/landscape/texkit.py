"""Small helpers for making seamless textures with numpy. Heights are in millimetres."""
import struct
import zlib

import numpy as np


def write_png(path, rgb):
    """rgb: float array (h, w, 3 or 4), 0..1"""
    a = (np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8)
    h, w, c = a.shape
    raw = np.concatenate([np.zeros((h, 1), np.uint8), a.reshape(h, w * c)], axis=1).tobytes()
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    head = struct.pack('>IIBBBBB', w, h, 8, {3: 2, 4: 6}[c], 0, 0, 0)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', head) + chunk(b'IDAT', zlib.compress(raw, 1)) + chunk(b'IEND', b''))


def noise(rng, h, w, beta, lo=0, hi=1e9, stretch=(1, 1)):
    """Seamless noise with a 1/f^beta spectrum between lo and hi cycles per tile, mean 0, deviation 1."""
    fy = np.fft.fftfreq(h)[:, None] * h * stretch[1]
    fx = np.fft.rfftfreq(w)[None, :] * w * stretch[0]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1
    amp = np.where((f >= lo) & (f <= hi), f ** (-beta), 0)
    amp[0, 0] = 0
    out = np.fft.irfft2(amp * np.fft.rfft2(rng.standard_normal((h, w))), s=(h, w))
    return (out / out.std()).astype(np.float32)


def blur(a, sigma):
    """Seamless Gaussian blur, sigma in pixels."""
    h, w = a.shape
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None, :]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * sigma) ** 2 * (fx * fx + fy * fy)), s=(h, w)).astype(np.float32)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def window(size, cx, cy, r):
    """Index arrays of a square patch that wraps round the tile edges, and its local x and y in pixels."""
    h, w = size
    x0, y0, r = int(np.floor(cx)), int(np.floor(cy)), int(np.ceil(r))
    xs, ys = np.arange(x0 - r, x0 + r + 1), np.arange(y0 - r, y0 + r + 1)
    return np.ix_(ys % h, xs % w), (xs - cx)[None, :], (ys - cy)[:, None]


def turn(x, y, angle):
    c, s = np.cos(angle), np.sin(angle)
    return x * c + y * s, -x * s + y * c


def cells(rng, h, w, n):
    """Seamless Worley noise with n x n cells: distance to the nearest edge between cells (in cells) and a cell id."""
    pts = rng.random((n, n, 2))
    gy, gx = np.mgrid[0:h, 0:w]
    u, v = gx / w * n, gy / h * n
    iu, iv = np.floor(u).astype(int), np.floor(v).astype(int)
    f1, f2 = np.full((h, w), 9.0), np.full((h, w), 9.0)
    ident = np.zeros((h, w), int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            cu, cv = iu + dx, iv + dy
            p = pts[cv % n, cu % n]
            d = np.hypot(cu + p[..., 0] - u, cv + p[..., 1] - v)
            near = d < f1
            f2 = np.where(near, f1, np.minimum(f2, d))
            ident = np.where(near, (cv % n) * n + cu % n, ident)
            f1 = np.where(near, d, f1)
    return (f2 - f1).astype(np.float32), ident


def normal_map(height, mm_per_px, depth, strength=1.0):
    """Red, green: slope along the texture's x and y (slope 1 = full range). Blue: height, 0..1 over `depth` mm round the middle."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * mm_per_px) * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / (2 * mm_per_px) * strength
    squash = lambda s: s / np.sqrt(1 + s * s) * 0.5 + 0.5
    return np.stack([squash(dx), squash(dy), height / depth + 0.5], -1)


def hollow(height, sigma):
    """How far a point lies below its surroundings, in millimetres (positive in hollows)."""
    return blur(height, sigma) - height


def warp(a, dx, dy):
    """Moves every pixel by (dx, dy), with smooth sampling, so that stamped shapes lose their perfect outlines."""
    h, w = a.shape
    gy, gx = np.mgrid[0:h, 0:w]
    x, y = gx + dx, gy + dy
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - x0).astype(np.float32), (y - y0).astype(np.float32)
    at = lambda i, j: a[(y0 + j) % h, (x0 + i) % w]
    return (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy

"""Smooth repeatable noise for large sets of points, -1..1."""
import numpy as np

N = 64
_rng = np.random.default_rng(1420)
_T3 = (_rng.random((N, N, N)) * 2 - 1).astype(np.float32)


def noise3(x, y, z):
    """Value noise, one bump per unit; repeats after 64 units, far more than any use here."""
    xi, yi, zi = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32), np.floor(z).astype(np.int32)
    u, v, w = (x - xi).astype(np.float32), (y - yi).astype(np.float32), (z - zi).astype(np.float32)
    u, v, w = u * u * (3 - 2 * u), v * v * (3 - 2 * v), w * w * (3 - 2 * w)
    x0, y0, z0 = xi % N, yi % N, zi % N
    x1, y1, z1 = (x0 + 1) % N, (y0 + 1) % N, (z0 + 1) % N
    a = _T3[x0, y0, z0] * (1 - u) + _T3[x1, y0, z0] * u
    b = _T3[x0, y1, z0] * (1 - u) + _T3[x1, y1, z0] * u
    c = _T3[x0, y0, z1] * (1 - u) + _T3[x1, y0, z1] * u
    d = _T3[x0, y1, z1] * (1 - u) + _T3[x1, y1, z1] * u
    return (a * (1 - v) + b * v) * (1 - w) + (c * (1 - v) + d * v) * w


def fbm3(x, y, z, octaves=4, gain=.5):
    out, amp = 0, 1.0
    for i in range(octaves):
        out = out + amp * noise3(x + 17.3 * i, y + 5.1 * i, z - 9.7 * i)
        x, y, z, amp = x * 2.03, y * 2.03, z * 2.03, amp * gain
    return out


def fbm2(x, z, octaves=4, seed=0.0, gain=.5):
    return fbm3(x, np.full_like(x, seed * 3.17 + .5), z, octaves, gain)


def hash2(i, j, seed=0):
    """A random number 0..1 for whole numbers."""
    h = (i.astype(np.int64) * 374761393 + j.astype(np.int64) * 668265263 + int(seed) * 1274126177) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    h = ((h ^ (h >> 16)) * 2246822519) & 0xffffffff
    return ((h ^ (h >> 15)) & 0xffffff).astype(np.float32) / 0xffffff

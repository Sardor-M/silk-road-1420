"""Distance-field sculpting with numpy: shapes are functions of points, blended softly.

Axes are the website's: +X the animal's left, +Y up, +Z forward. Metres.
"""
import numpy as np

F = np.float32


def curve(points, n=48):
    """Smooth curve (Catmull-Rom, centripetal spacing) through rows of numbers."""
    p = np.asarray(points, F)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    seg = len(p) - 3
    for t in np.linspace(0, seg, n):
        i = min(int(t), seg - 1)
        u = t - i
        a, b, c, d = p[i:i + 4]
        out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.asarray(out, F)


def smin(a, b, k):
    """Soft union. k is the width of the blend in metres."""
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def ellipsoid(p, c, r, rot=None):
    """rot: 3x3 matrix whose rows are the ellipsoid's own axes."""
    q = p - np.asarray(c, F)
    if rot is not None:
        q = q @ np.asarray(rot, F).T
    r = np.asarray(r, F)
    k0 = np.linalg.norm(q / r, axis=1)
    k1 = np.linalg.norm(q / (r * r), axis=1)
    return np.where(k1 > 1e-6, k0 * (k0 - 1) / np.maximum(k1, 1e-6), -r.min()).astype(F)


def tilt(deg):
    """Axes turned about X: positive tips the front (+Z) upward."""
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], F)


def along(p, c, soft=0.03):
    """Smoothed position (sample index, fractional) of the nearest point on a curve."""
    out = np.empty(len(p), F)
    n = np.arange(len(c), dtype=F)
    for a in range(0, len(p), 40000):
        q = p[a:a + 40000]
        d2 = (q * q).sum(1)[:, None] - 2 * q @ c.T + (c * c).sum(1)[None]
        d2 -= d2.min(1, keepdims=True)
        w = np.exp(-d2 / (2 * soft * soft))
        out[a:a + 40000] = (w @ n) / w.sum(1)
    return out


def tube(p, stations, n=40, side=(1, 0, 0), soft=0.03):
    """A limb: rows of (x, y, z, half width, half depth in front/above, half depth behind/below).

    The nearest point is found softly, so the inside of a bend stays smooth.
    """
    s = curve(stations, n)
    c, r = s[:, :3], np.maximum(s[:, 3:], 0.002)
    t = np.gradient(c, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    nor = np.cross(t, np.asarray(side, F))
    nor /= np.linalg.norm(nor, axis=1, keepdims=True)
    lat = np.cross(nor, t)
    k = along(p, c, soft)
    i = np.clip(k.astype(int), 0, n - 2)
    w = (k - i)[:, None]
    mix = lambda a: a[i] * (1 - w) + a[i + 1] * w
    rel, rr = p - mix(c), mix(r)
    x, y, z = (rel * mix(lat)).sum(1), (rel * mix(nor)).sum(1), (rel * mix(t)).sum(1)
    ry = np.where(y > 0, rr[:, 1], rr[:, 2])
    rz = np.minimum(ry, rr[:, 0])
    k0 = np.sqrt((x / rr[:, 0]) ** 2 + (y / ry) ** 2 + (z / rz) ** 2)
    k1 = np.sqrt((x / rr[:, 0] ** 2) ** 2 + (y / ry ** 2) ** 2 + (z / rz ** 2) ** 2)
    return np.where(k1 > 1e-6, k0 * (k0 - 1) / np.maximum(k1, 1e-6), -rz).astype(F)


def box(p, c, half, r=0.02, rot=None):
    q = p - np.asarray(c, F)
    if rot is not None:
        q = q @ np.asarray(rot, F).T
    q = np.abs(q) - (np.asarray(half, F) - r)
    return (np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r).astype(F)


def gradient(f, p, e=0.0015):
    g = np.empty_like(p)
    for i in range(3):
        o = np.zeros(3, F)
        o[i] = e
        g[:, i] = (f(p + o) - f(p - o)) / (2 * e)
    return g


def normals(f, p, e=0.0015):
    g = gradient(f, p, e)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-8)


def project(f, p, steps=4, level=0.0, limit=0.02):
    """Moves points onto the surface."""
    p = p.astype(F).copy()
    for _ in range(steps):
        g = gradient(f, p)
        d = f(p) - level
        p -= g * np.clip(d / np.maximum((g * g).sum(1), 0.05), -limit, limit)[:, None]
    return p


# ---------- noise ----------
def _hash(i, seed):
    h = (i[..., 0] * 374761393 + i[..., 1] * 668265263 + i[..., 2] * 2147483647 + seed * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFF) / F(0xFFFFFF)


def noise(p, freq=1.0, seed=0):
    """Value noise, 0..1."""
    q = np.asarray(p, np.float64) * freq
    i = np.floor(q).astype(np.int64)
    f = (q - i)
    f = f * f * f * (f * (f * 6 - 15) + 10)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                out = out + w * _hash(i + np.array([dx, dy, dz]), seed)
    return out.astype(F)


def fbm(p, freq=1.0, octaves=4, seed=0):
    a, s, t = 0.5, 0, 0
    for o in range(octaves):
        s = s + a * noise(p, freq * 2 ** o, seed + o * 17)
        t += a
        a *= 0.5
    return s / t


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------- surface extraction ----------
def mesh(f, lo, hi, voxel, mirror=False, adaptivity=0.0):
    """Triangle/quad mesh of f = 0. Only cells near the surface are worked out finely."""
    import openvdb as vdb
    lo, hi = np.asarray(lo, F), np.asarray(hi, F)
    if mirror:
        lo = np.array([0, lo[1], lo[2]], F)
    B = 8
    blocks = np.ceil((hi - lo) / (voxel * B)).astype(int)
    size = voxel * B
    centre = np.stack(np.meshgrid(*[np.arange(n) for n in blocks], indexing='ij'), -1).reshape(-1, 3)
    coarse = f((lo + (centre + 0.5) * size).astype(F))
    grid = np.repeat(np.repeat(np.repeat(coarse.reshape(blocks), B, 0), B, 1), B, 2).astype(F)
    near = np.nonzero(np.abs(coarse) < size * 1.6)[0]
    off = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3)
    for a in range(0, len(near), 1500):
        idx = centre[near[a:a + 1500]][:, None, :] * B + off[None]
        flat = idx.reshape(-1, 3)
        d = f((lo + (flat + (0 if mirror else 0)) * voxel).astype(F))
        grid[flat[:, 0], flat[:, 1], flat[:, 2]] = d
    if mirror:
        grid = np.concatenate([grid[:0:-1], grid], 0)
        origin = np.array([-(blocks[0] * B - 1) * voxel, lo[1], lo[2]])
    else:
        origin = lo
    g = vdb.FloatGrid(1.0)
    g.copyFromArray(grid)
    pts, tris, quads = g.convertToPolygons(0.0, adaptivity)
    return (pts * voxel + origin).astype(F), tris, quads

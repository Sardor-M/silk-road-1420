"""Sculpting with distance fields.

A shape is a function f(p) -> distance, p being an (..., 3) float32 array in metres
(+X the person's left, +Y up, +Z forward). Negative is inside. Shapes are combined,
folded and cut as formulas, then turned into triangles once, at the end.
"""
from concurrent.futures import ThreadPoolExecutor

import numpy as np

F = np.float32
THREADS = ThreadPoolExecutor(6)


def vec(*v):
    return np.array(v, F)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- noise
_perm = np.random.default_rng(1420).permutation(256).astype(np.int32)
_perm = np.concatenate([_perm, _perm])
_grad = np.random.default_rng(7).normal(size=(256, 3)).astype(F)
_grad /= np.linalg.norm(_grad, axis=1, keepdims=True)


def noise(p):
    """Gradient noise, about -0.7..0.7."""
    i = np.floor(p).astype(np.int32)
    f = (p - i).astype(F)
    u = f * f * f * (f * (f * 6 - 15) + 10)
    i &= 255
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = _perm[_perm[_perm[(i[..., 0] + dx) & 255] + ((i[..., 1] + dy) & 255)] + ((i[..., 2] + dz) & 255)]
                g = _grad[h]
                d = g[..., 0] * (f[..., 0] - dx) + g[..., 1] * (f[..., 1] - dy) + g[..., 2] * (f[..., 2] - dz)
                w = (u[..., 0] if dx else 1 - u[..., 0]) * (u[..., 1] if dy else 1 - u[..., 1]) * (u[..., 2] if dz else 1 - u[..., 2])
                out = out + w * d
    return out


# ---------------------------------------------------------------- shapes
def length(v):
    return np.sqrt((v * v).sum(-1))


def outside(*excess):
    """Distance to a box from how far a point lies beyond each pair of its faces."""
    return np.sqrt(sum(np.maximum(e, 0) ** 2 for e in excess))


def ellipsoid(p, c, r):
    q = p - vec(*c)
    r = vec(*r)
    k0 = length(q / r)
    k1 = length(q / (r * r))
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def sphere(p, c, r):
    return length(p - vec(*c)) - r


def segment(p, a, b):
    """Closest point on a segment: returns (vector from it, position along it 0..1)."""
    a, b = vec(*a), vec(*b)
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return p - (a + t[..., None] * ab), t


def cone(p, a, b, ra, rb):
    """Capsule whose radius changes from ra to rb."""
    d, t = segment(p, a, b)
    return length(d) - (ra + (rb - ra) * t)


def polyline(p, pts):
    """Distance to a chain of segments and arc length of the closest point."""
    best = np.full(p.shape[:-1], 1e9, F)
    along = np.zeros(p.shape[:-1], F)
    s = 0.0
    for a, b in zip(pts[:-1], pts[1:]):
        d, t = segment(p, a, b)
        d = length(d)
        L = float(np.linalg.norm(np.subtract(b, a)))
        m = d < best
        best = np.where(m, d, best)
        along = np.where(m, s + t * L, along)
        s += L
    return best, along


def box(p, c, half, r=0.0):
    q = np.abs(p - vec(*c)) - (vec(*half) - r)
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r


def cylinder(p, c, r, h, axis=1, round_=0.0):
    q = p - vec(*c)
    others = [i for i in range(3) if i != axis]
    dr = np.hypot(q[..., others[0]], q[..., others[1]]) - r + round_
    dh = np.abs(q[..., axis]) - h + round_
    return np.minimum(np.maximum(dr, dh), 0) + np.hypot(np.maximum(dr, 0), np.maximum(dh, 0)) - round_


def loft(p, table, power=2.0):
    """Upright solid with elliptical slices. table rows: y, half width, half depth, centre z."""
    t = np.array(sorted(table), F)
    y = p[..., 1]
    a, b, cz = (np.interp(y, t[:, 0], t[:, i]).astype(F) for i in (1, 2, 3))
    x, z = np.abs(p[..., 0]) / a, np.abs(p[..., 2] - cz) / b
    k = (x ** power + z ** power) ** (1 / power)
    # distance estimate: value over slope, then a little less because the sides lean
    r = np.maximum(np.hypot(p[..., 0], p[..., 2] - cz), 1e-4)
    d = (k - 1) * r / np.maximum(k, 1e-4)
    cap = np.maximum(t[0, 0] - y, y - t[-1, 0])
    return np.maximum(d * 0.95, cap)


# ---------------------------------------------------------------- combining
def union(a, b, k=0.0):
    if np.ndim(k) == 0 and k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def cut(a, b, k=0.0):
    """a without b"""
    return -union(-a, b, k)


def both(a, b, k=0.0):
    return -union(-a, -b, k)


def rotate(p, c, axis, angle):
    """Turns space, so that a shape evaluated on the result appears turned by `angle` about `c`."""
    c = vec(*c)
    q = p - c
    s, co = np.sin(-angle), np.cos(-angle)
    i, j = [(1, 2), (2, 0), (0, 1)][axis]
    out = q.copy()
    out[..., i] = q[..., i] * co - q[..., j] * s
    out[..., j] = q[..., i] * s + q[..., j] * co
    return out + c


# ---------------------------------------------------------------- triangles
def gradient(f, p, e=0.0015):
    g = np.stack([f(p + vec(*(e if i == k else 0 for i in range(3))))
                  - f(p - vec(*(e if i == k else 0 for i in range(3)))) for k in range(3)], -1)
    return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9), np.linalg.norm(g, axis=-1) / (2 * e)


BLOCK = 8


def _sample(f, lo, step, blocks):
    """The field on a grid, worked out only in blocks the surface may pass through; elsewhere just its sign."""
    lo, size = np.array(lo, F), BLOCK * step
    at = np.stack(np.meshgrid(*[np.arange(b) for b in blocks], indexing='ij'), -1).reshape(-1, 3)
    middles = np.array_split((lo + (at + .5) * size).astype(F), max(1, len(at) // 60000))
    middle = np.concatenate(list(THREADS.map(f, middles)))
    v = np.where(middle < 0, F(-1), F(1)).reshape(blocks).repeat(BLOCK, 0).repeat(BLOCK, 1).repeat(BLOCK, 2)
    near = at[np.abs(middle) < size * 1.45 + .008]
    k = np.arange(BLOCK)
    inner = np.stack(np.meshgrid(k, k, k, indexing='ij'), -1).reshape(-1, 3)

    def fill(some):
        ids = (some[:, None] * BLOCK + inner).reshape(-1, 3)
        v[tuple(ids.T)] = f((lo + ids * F(step)).astype(F))
    list(THREADS.map(fill, np.array_split(near, max(1, len(near) // 300))))
    return v


def surface(f, lo, hi, step):
    """Surface nets: one vertex per cell the surface crosses, one quad per crossed edge."""
    blocks = [int(np.ceil((h - l) / step / BLOCK)) + 1 for l, h in zip(lo, hi)]
    n = [b * BLOCK for b in blocks]
    v = _sample(f, lo, step, blocks)
    inside = v < 0
    cells = tuple(k - 1 for k in n)
    acc, cnt = np.zeros(cells + (3,), F), np.zeros(cells, F)
    crossings = []
    for ax in range(3):
        a = [slice(None)] * 3
        b = [slice(None)] * 3
        a[ax] = slice(0, -1)
        b[ax] = slice(1, None)
        va, vb = v[tuple(a)], v[tuple(b)]
        idx = np.argwhere(inside[tuple(a)] != inside[tuple(b)])
        ia = tuple(idx.T)
        t = va[ia] / (va[ia] - vb[ia])
        pos = idx.astype(F)
        pos[:, ax] += t
        o1, o2 = [k for k in range(3) if k != ax]
        for d1 in (0, 1):
            for d2 in (0, 1):
                c = idx.copy()
                c[:, o1] -= d1
                c[:, o2] -= d2
                ok = ((c >= 0) & (c < np.array(cells))).all(1)
                np.add.at(acc, tuple(c[ok].T), pos[ok])
                np.add.at(cnt, tuple(c[ok].T), 1)
        crossings.append((ax, o1, o2, idx, inside[tuple(a)][ia]))
    used = cnt > 0
    ids = np.full(cells, -1, np.int64)
    ids[used] = np.arange(used.sum())
    verts = acc[used] / cnt[used][:, None] * step + np.array(lo, F)
    quads = []
    for ax, o1, o2, idx, starts_inside in crossings:
        ok = (idx[:, o1] > 0) & (idx[:, o2] > 0) & (idx[:, o1] < cells[o1]) & (idx[:, o2] < cells[o2])
        idx, s = idx[ok], starts_inside[ok]
        def at(d1, d2):
            c = idx.copy()
            c[:, o1] -= d1
            c[:, o2] -= d2
            return ids[tuple(c.T)]
        q = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], 1)
        flip = s if ax != 1 else ~s
        q[~flip] = q[~flip][:, ::-1]
        quads.append(q)
    return verts, np.concatenate(quads)


def settle(f, v, steps=3):
    """Moves points onto the exact surface."""
    for _ in range(steps):
        g, slope = gradient(f, v)
        d = f(v)
        v = v - g * np.clip(d / np.maximum(slope, 0.5), -0.004, 0.004)[:, None]
    return v.astype(F)


def openness(f, p, n, reach=0.16):
    """How much open air each point sees, 0 (deep crease) to 1."""
    occ = 0
    for h, w in ((0.006, 0.9), (0.014, 0.8), (0.03, 0.65), (0.06, 0.5), (reach, 0.3)):
        occ = occ + w * np.clip((h - f(p + n * h)) / h, 0, 1.2)
    return np.clip(1 - occ * 0.42, 0.08, 1).astype(F)

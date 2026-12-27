"""Locks of wool as curved strips, plus the coarse mesh the fuzzy shells grow from."""
import numpy as np
from sdf import F, normals, smoothstep as ss
import coat
import rig

WIDEST = 0.045     # metres


def scatter(p, n, t, count, weight, seed):
    """Random points on a mesh. weight: relative density per point of the mesh."""
    rng = np.random.default_rng(seed)
    a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1) * weight[t].mean(1)
    i = rng.choice(len(t), count, p=area / area.sum())
    u, v = rng.random((2, count))
    f = u + v > 1
    u[f], v[f] = 1 - u[f], 1 - v[f]
    w = np.stack([1 - u - v, u, v], 1)[:, :, None]
    q, m = (p[t[i]] * w).sum(1), (n[t[i]] * w).sum(1)
    return q.astype(F), (m / np.linalg.norm(m, axis=1, keepdims=True)).astype(F), rng


def locks(field, p, n, t, count, free, seed=1, columns=8, wide=1.0):
    """free(points) -> 0..1: where wool may grow (0 under the tack)."""
    r = coat.regions(p)
    L = coat.length(p, r)
    density = ss(0.018, 0.040, L) * (0.75 + 8 * L + 3.5 * r['crown'] + 1.2 * r['humps'] + 1.6 * r['tail'] * 4 + 0.7 * r['arm'] + 0.8 * r['throat'] + 5 * r['beard']) * free(p)
    q, m, rng = scatter(p, n, t, count, density, seed)
    r = coat.regions(q)
    L = coat.length(q, r) * rng.uniform(0.75, 1.25, count)
    d = coat.comb(q, m, r)
    up = np.array([0, 1, 0], F)
    # how far a lock stands off the skin before it falls
    lift = 0.55 + 0.75 * r['humps'] + 0.6 * r['crown'] + 0.25 * r['crest']
    lift = (lift * rng.uniform(0.7, 1.3, count))[:, None]
    fall = (0.35 + 1.0 * r['beard'] + 1.3 * r['throat'] + 0.9 * r['arm'] + 0.6 * r['belly'] + 0.35 * r['humps'] + 1.5 * r['tail'])[:, None]
    side = np.cross(d, m)
    swirl = rng.normal(0, 0.45, (count, 1))
    d = d + side * swirl
    d[:, 1] += 1.1 * r['humps']                                       # tufts rise before they flop over
    seg = 3
    s = np.linspace(0, 1, seg + 1)
    pts = [q - m * 0.004]
    curl = rng.normal(0, 0.5, (count, 1))
    for k in range(seg):
        u = (k + 0.5) / seg
        go = m * lift * (1 - u) ** 1.4 + d * (0.6 + 0.4 * u) - up * fall * u ** 0.8 + side * curl * np.sin(u * 5 + curl * 3) * 0.6
        go /= np.linalg.norm(go, axis=1, keepdims=True)
        nxt = pts[-1] + go * (L / seg)[:, None]
        dist = field(nxt)
        inside = dist < 0.007
        if inside.any():
            g = normals(field, nxt[inside], 0.004)
            nxt[inside] += g * (0.007 - dist[inside])[:, None]
        pts.append(nxt.astype(F))
    pts = np.stack(pts, 1)                                            # count, seg+1, 3
    along = np.gradient(pts, axis=1)
    along /= np.maximum(np.linalg.norm(along, axis=2, keepdims=True), 1e-6)
    # turn each strip a little about its own length so none is seen edge-on everywhere
    face = m[:, None] + rng.normal(0, 0.55, (count, 1, 3)) * (0.5 + r['throat'][:, None, None] + r['tail'][:, None, None] * 2)
    across = np.cross(along, face)
    across /= np.maximum(np.linalg.norm(across, axis=2, keepdims=True), 1e-6)
    width = (0.010 + 0.085 * L) * rng.uniform(0.8, 1.3, count) * wide * (1 - 0.45 * r['tail'])
    w = width[:, None, None] * np.interp(s, [0, 0.25, 1], [0.75, 1, 0.8])[None, :, None]
    normal = m[:, None] * 0.9 + np.cross(across, along) * 0.25 * np.sign((np.cross(across, along) * m[:, None]).sum(2, keepdims=True)) + rng.normal(0, 0.16, (count, 1, 3))
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    tint = coat.color(q, r, wool=True) * rng.uniform(0.90, 1.10, count)[:, None]
    base = rig.skin_weights(q)
    W = np.repeat(base[:, None], seg + 1, 1)
    sway = r['throat'][:, None] * (s[None] ** 1.3) * 0.75
    low = ss(30, 22, r['t'])[:, None]
    W *= (1 - sway)[..., None]
    W[..., rig.ID['mane']] += sway * low
    W[..., rig.ID['beard']] += sway * (1 - low)
    return strips(pts, across, w[..., 0], normal, tint, W, rng.integers(0, columns, count), rng.random(count) < 0.5, columns)


def strips(points, across, half_width, normal, tint, weights, column, flip, columns=8):
    """Centre lines of four points each; src/actors/camel/strips.js widens them into ribbons.

    `lock` holds the half width (in units of WIDEST) and the column of the picture, negative when mirrored.
    """
    n, k = points.shape[:2]
    lock = np.stack([half_width / WIDEST, np.repeat(((column + 0.5) / columns * np.where(flip, -1, 1))[:, None], k, 1)], 2)
    return dict(pos=points.reshape(-1, 3).astype(F), nor=normal.reshape(-1, 3), color=np.repeat(tint[:, None], k, 1).reshape(-1, 3).astype(F),
                weights=weights.reshape(-1, len(rig.NAMES)), index=np.zeros((1, 3), np.int32), extra={'across': across.reshape(-1, 3), 'lock': lock.reshape(-1, 2)})


def merge(parts):
    """Several sets of strips in one."""
    out = {k: np.concatenate([q[k] for q in parts]) for k in ('pos', 'nor', 'color', 'weights')}
    out['index'] = parts[0]['index']
    out['extra'] = {k: np.concatenate([q['extra'][k] for q in parts]) for k in ('across', 'lock')}
    return out


def fuzz_base(p, n, t, uv_metres, free):
    """Skin patch that carries the shells: colour, comb direction, and length in the alpha channel."""
    r = coat.regions(p)
    L = np.minimum(coat.length(p, r), 0.055) * free(p)
    keep = (L[t] > 0.0015).any(1)
    used, index = np.unique(t[keep], return_inverse=True)
    p, n, L = p[used], n[used], L[used]
    r = {k: v[used] for k, v in r.items()}
    long = ss(0.012, 0.030, L)[:, None]
    rgba = np.concatenate([coat.color(p, r, wool=True) * long + coat.color(p, r) * (1 - long), (L / 0.06)[:, None]], 1)
    return dict(pos=p, nor=n, uv=uv_metres[used], color=rgba, weights=rig.skin_weights(p), index=index.reshape(-1, 3),
                extra={'comb': coat.comb(p, n, r)})


def lashes(eye, out, up, name):
    """Two rows of long lashes on the edge of an upper lid that turns with bone `name`."""
    rng = np.random.default_rng(3)
    along = np.cross(up, out)
    s = np.array([0, 0.33, 0.67, 1], F)[:, None]
    pts, side, nor, column = [], [], [], []
    for row, (r0, reach) in enumerate(((0.0278, 0.030), (0.0285, 0.024))):
        for a in np.linspace(-1.05, 1.05, 11) + rng.normal(0, 0.03, 11):
            d = out * np.cos(a) + along * np.sin(a)
            pts.append(eye + d * r0 + up * 0.001 * row + d * reach * s + up * (s * s * 0.020 - s * 0.016))
            across = np.cross(d, up)
            side.append(np.repeat(across[None] / np.linalg.norm(across), 4, 0))
            nor.append(np.repeat((d + up * 0.6)[None], 4, 0)); column.append(row)
    n = len(pts)
    nor = np.array(nor, F)
    return strips(np.array(pts, F), np.array(side, F), np.tile(0.0052 * (1 - 0.3 * s[:, 0]), (n, 1)), nor / np.linalg.norm(nor, axis=2, keepdims=True),
                  np.tile(np.array([0.10, 0.07, 0.05], F), (n, 1)), rig.only(n * 4, name).reshape(n, 4, -1), np.array(column), np.zeros(n, bool))

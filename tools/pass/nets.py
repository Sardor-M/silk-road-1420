"""Turns a solid (positive inside) into a mesh that keeps the sharp edges of broken rock:
surface nets, then each corner is pulled onto the planes around it."""
import numpy as np


def gradient(solid, p, e):
    """Outward normal at points, from four samples."""
    k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], np.float32)
    g = np.zeros_like(p)
    for d in k:
        g -= d * solid(p + d * e)[:, None]
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


def extract(solid, origin, count, cell, spill=.04, block=8):
    """Cells 0..count-1 on each axis belong to this piece; one more row on the low side is made so that neighbours join exactly."""
    n = count + 2                                      # corner points from -1 to count
    ax = [origin[a] + (np.arange(n) - 1) * cell for a in range(3)]
    # find where the surface may be, on a coarse grid first
    d = np.full((n, n, n), np.nan, np.float32)
    c = np.arange(0, n + block - 1, block).clip(max=n - 1)
    c = np.unique(c)
    X, Y, Z = np.meshgrid(ax[0][c], ax[1][c], ax[2][c], indexing='ij')
    coarse = solid(np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)).reshape(X.shape)
    reach = block * cell * .75 + 1.3
    for i in range(len(c) - 1):
        for j in range(len(c) - 1):
            for k in range(len(c) - 1):
                v = coarse[i:i + 2, j:j + 2, k:k + 2]
                s = np.s_[c[i]:c[i + 1] + 1, c[j]:c[j + 1] + 1, c[k]:c[k + 1] + 1]
                if v.min() > reach or v.max() < -reach:
                    d[s] = np.where(np.isnan(d[s]), v.mean(), d[s])
                else:
                    gx, gy, gz = np.meshgrid(ax[0][s[0]], ax[1][s[1]], ax[2][s[2]], indexing='ij')
                    d[s] = solid(np.stack([gx.ravel(), gy.ravel(), gz.ravel()], 1)).reshape(gx.shape)
    inside = d > 0
    m = n - 1
    corner = lambda a, o: a[o[0]:o[0] + m, o[1]:o[1] + m, o[2]:o[2] + m]
    offs = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    total = sum(corner(inside, o).astype(np.int8) for o in offs)
    mixed = (total > 0) & (total < 8)
    cells = np.argwhere(mixed)
    if not len(cells):
        return None
    ids = np.full((m, m, m), -1, np.int64)
    ids[mixed] = np.arange(len(cells))
    base = np.stack([ax[a][cells[:, a]] for a in range(3)], 1)
    hits, owner = [], []
    for a in offs:
        for axis in range(3):
            if a[axis]:
                continue
            b = list(a); b[axis] = 1
            da, db = corner(d, a)[mixed], corner(d, tuple(b))[mixed]
            cross = np.nonzero((da > 0) != (db > 0))[0]
            t = da[cross] / (da[cross] - db[cross])
            p = np.tile(np.array(a, np.float32), (len(cross), 1))
            p[:, axis] = t
            hits.append(base[cross] + p * cell); owner.append(cross)
    hits, owner = np.concatenate(hits).astype(np.float32), np.concatenate(owner)
    w = np.bincount(owner, minlength=len(cells)).astype(np.float32)
    mean = lambda v: np.stack([np.bincount(owner, v[:, a], len(cells)) for a in range(3)], 1).astype(np.float32) / w[:, None]
    centre = mean(hits)
    normals = gradient(solid, hits, min(.12, cell * .4))
    verts = centre.copy()
    for _ in range(7):       # slide each corner toward all the planes that cross its cell
        gap = ((hits - verts[owner]) * normals).sum(1)
        verts += mean(normals * gap[:, None]) * 1.5
    verts = np.clip(verts, base - spill * cell, base + (1 + spill) * cell)      # a corner that leaves its cell folds the skin over
    faces = []
    for axis in range(3):
        u, v = (axis + 1) % 3, (axis + 2) % 3
        lo = [slice(1, m)] * 3; hi = [slice(1, m)] * 3
        lo[axis], hi[axis] = slice(1, m), slice(2, m + 1)
        a, b = inside[tuple(lo)], inside[tuple(hi)]
        edge = np.argwhere(a != b)
        if not len(edge):
            continue
        flip = a[tuple(edge.T)]
        edge = edge + 1
        ring = []
        for du, dv in ((0, 0), (1, 0), (0, 1), (1, 1)):
            o = edge.copy(); o[:, u] -= du; o[:, v] -= dv
            ring.append(ids[tuple(o.T)])
        faces.append(np.column_stack(ring + [flip]))
    if not faces:
        return None
    faces = np.concatenate(faces)
    return verts, faces[(faces[:, :4] >= 0).all(1)]


def corners_in_order(faces):
    """Each face holds the corner cells (0,0) (1,0) (0,1) (1,1) and a flag; this gives them anticlockwise as seen from outside."""
    ring = faces[:, [0, 1, 3, 2]]
    return np.where(faces[:, 4:5] > 0, ring, ring[:, ::-1])


def rim(faces):
    """Edges with a face on one side only."""
    q = corners_in_order(faces)
    e = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]])
    key = np.sort(e, 1)
    _, first, count = np.unique(key[:, 0] * (1 << 32) + key[:, 1], return_index=True, return_counts=True)
    e = e[first[count == 1]]
    return e[np.argsort(e[:, 0], kind='stable')]

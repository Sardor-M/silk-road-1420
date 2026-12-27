"""Small tiling pictures drawn strand by strand."""
import numpy as np
from sdf import F, smoothstep as ss


def lock_atlas(w=1024, h=512, columns=8, strands=30, seed=4):
    """Wavy locks, one per column, root at the top row (v = 1). RGB brightness, A cover."""
    rng = np.random.default_rng(seed)
    cw = w // columns
    out = np.zeros((h, w, 4), F)
    v = (np.arange(h) + 0.5) / h                       # bottom first: 0 tip, 1 root
    s = 1 - v
    X = np.arange(cw)[None, :] + 0.5
    for c in range(columns):
        shade, cover, depth = np.zeros((h, cw), F), np.zeros((h, cw), F), np.full((h, cw), -1.0, F)
        big = rng.uniform(0, 6.28)
        pinch = rng.uniform(0.45, 0.8)
        for _ in range(strands):
            u0 = rng.normal(0, 0.24)
            end = np.clip(rng.normal(0.86, 0.13), 0.35, 1.0)
            x = u0 * (1 - pinch * ss(0.15, 1.0, s)) + 0.055 * np.sin(s * rng.uniform(9, 12) + big) * ss(0, 0.4, s)
            x = x + 0.022 * np.sin(s * rng.uniform(16, 30) + rng.uniform(0, 6.28)) + rng.normal(0, 0.05) * s ** 2
            x = (np.clip(x, -0.47, 0.47) + 0.5) * cw
            r = rng.uniform(0.7, 1.5) * (1 - 0.65 * ss(0.55, 1.0, s / end)) * (s < end)
            a = np.clip(r[:, None] + 0.5 - np.abs(X - x[:, None]), 0, 1)
            z = rng.random()
            tone = 0.50 + 0.5 * z + 0.10 * np.sin(s * 14 + z * 20)[:, None] - 0.18 * np.abs(X - x[:, None]) / np.maximum(r[:, None], 0.5)
            over = a > 0.35
            top = over & (z > depth)
            shade = np.where(top, tone, shade)
            depth = np.where(top, z, depth)
            cover = np.maximum(cover, a)
        shade = np.where(cover > 0.02, np.where(shade > 0, shade, 0.7), 0.7)
        out[:, c * cw:(c + 1) * cw, :3] = np.clip(shade, 0, 1)[..., None]
        out[:, c * cw:(c + 1) * cw, 3] = cover
    return out


def strand_tile(n=512, hairs=5200, clumps=260, seed=9):
    """Tile of hair ends for the shells. R: height of the hair at this spot, G: tone, B: clump id."""
    rng = np.random.default_rng(seed)
    c = rng.random((clumps, 2)) * n
    lift, tone = rng.uniform(0.55, 1.0, clumps), rng.random(clumps)
    Y, X = np.meshgrid(np.arange(n) + 0.5, np.arange(n) + 0.5, indexing='ij')
    best, near = np.full((n, n), 1e9, F), np.zeros((n, n), int)
    for i, (cx, cy) in enumerate(c):
        dx, dy = np.abs(X - cx), np.abs(Y - cy)
        d = np.minimum(dx, n - dx) ** 2 + np.minimum(dy, n - dy) ** 2
        near = np.where(d < best, i, near)
        best = np.minimum(best, d)
    mound = ss(20, 4, np.sqrt(best)) * 0.75 + 0.25
    out = np.zeros((n, n, 3), F)
    out[..., 1], out[..., 2] = 0.5, tone[near]
    for _ in range(hairs):
        x, y = rng.random(2) * n
        k = near[int(y), int(x)]
        r = rng.uniform(1.6, 2.6)
        top = np.clip(lift[k] * mound[int(y), int(x)] * rng.uniform(0.75, 1.15), 0, 1)
        i = np.arange(int(x) - 3, int(x) + 4)
        j = np.arange(int(y) - 3, int(y) + 4)
        d = np.sqrt((i[None] + 0.5 - x) ** 2 + (j[:, None] + 0.5 - y) ** 2) / r
        height = top * np.clip(1.0 - d ** 2, 0, 1) ** 0.5
        jj, ii = np.ix_(j % n, i % n)
        win = height > out[jj, ii, 0]
        out[jj, ii, 0] = np.where(win, height, out[jj, ii, 0])
        out[jj, ii, 1] = np.where(win, rng.random(), out[jj, ii, 1])
    return out

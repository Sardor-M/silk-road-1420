"""Paints the atlas for everything woven, carved or cast. Pictures are arrays with the bottom row first."""
import numpy as np
from sdf import F, noise, smoothstep as ss

SIZE = 2048
# name: (u0, v0, u1, v1)
RECT = {
    'blanket': (0.0, 0.5, 0.5, 1.0), 'bag': (0.5, 0.625, 1.0, 1.0), 'carpet': (0.5, 0.375, 0.875, 0.625), 'rollend': (0.875, 0.5, 1.0, 0.625),
    'pad': (0.0, 0.25, 0.25, 0.5), 'band': (0.0, 0.1875, 1.0, 0.25), 'strap': (0.0, 0.140625, 1.0, 0.1875),
    'tassel': (0.25, 0.375, 0.3125, 0.5), 'tasselB': (0.3125, 0.375, 0.375, 0.5), 'pom': (0.375, 0.4375, 0.4375, 0.5), 'pomB': (0.4375, 0.4375, 0.5, 0.5),
    'leather': (0.25, 0.25, 0.375, 0.375), 'wood': (0.375, 0.25, 0.5, 0.375), 'bronze': (0.875, 0.375, 1.0, 0.5), 'rope': (0.375, 0.375, 0.5, 0.4375),
    'sack': (0.5, 0.25, 0.75, 0.375), 'indigo': (0.75, 0.25, 1.0, 0.375),
}
C = {k: np.array(v, F) / 255 for k, v in dict(
    red=(148, 30, 26), deep=(92, 20, 24), blue=(28, 44, 82), sky=(70, 112, 130), ivory=(214, 196, 158), ochre=(196, 132, 44),
    brown=(74, 46, 32), green=(62, 82, 56), felt=(168, 150, 124), leather=(104, 62, 36), wood=(110, 72, 42), bronze=(176, 124, 62)).items()}


def lay(img, color, w):
    img[:] = img * (1 - w[..., None]) + color * w[..., None]


def tri(x):
    """Zigzag 0..1..0 with period 1."""
    return 1 - np.abs((x % 1) * 2 - 1)


def gul(img, x, y, palette):
    """Stepped octagon medallion, the old Turkmen tribal motif. x, y in -1..1 around its centre."""
    a, b = np.abs(x), np.abs(y)
    m = np.maximum(np.maximum(a, b), (a + b) * 0.70)
    for r, c in zip((0.92, 0.80, 0.66, 0.46, 0.34), palette):
        lay(img, C[c], (m < r).astype(F))
    d = a + b
    lay(img, C['ivory'], ((d < 0.26) & (d > 0.14)).astype(F))
    hook = (np.abs(d - 0.60) < 0.045) & (np.minimum(a, b) > 0.10)
    lay(img, C['ivory'], hook.astype(F))
    quarter = (x * y > 0) & (m < 0.80) & (m > 0.66)
    lay(img, C['ivory'], quarter.astype(F) * 0.85)


def border(img, along, across, n, ground, a, b):
    """Band of linked diamonds between two thin guard stripes. across 0..1."""
    lay(img, C[ground], np.ones(along.shape, F))
    d = tri(along * n) + np.abs(across - 0.5) * 2.4
    lay(img, C[a], (np.abs(d - 1.0) < 0.17).astype(F))
    d2 = tri(along * n + 0.5) + np.abs(across - 0.5) * 2.4
    lay(img, C[b], (d2 > 1.62).astype(F) * (np.abs(across - 0.5) < 0.3))
    lay(img, C[a], ((d < 0.45)).astype(F))
    for lo, hi, c in ((0.0, 0.07, 'brown'), (0.07, 0.13, 'ivory'), (0.87, 0.93, 'ivory'), (0.93, 1.0, 'brown')):
        lay(img, C[c], ((across >= lo) & (across < hi)).astype(F))


def grid(w, h, knots_x=None, knots_y=None):
    """Coordinates 0..1, snapped to knots when asked, so curves step like real weaving."""
    x, y = (np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h
    if knots_x:
        x = (np.floor(x * knots_x) + 0.5) / knots_x
        y = (np.floor(y * knots_y) + 0.5) / knots_y
    return np.meshgrid(x, y)


def weave(w, h, kx, ky, depth=1.0):
    """Height of a knotted or woven surface."""
    x, y = grid(w, h)
    p = np.stack([x * kx, y * ky, np.zeros_like(x)], -1)
    return (np.abs(np.sin(np.pi * x * kx)) ** 0.5 * np.abs(np.sin(np.pi * y * ky)) ** 0.5 * 0.7 + noise(p, 1.0, 3) * 0.8) * depth


def rug(w, h, kx, ky, rows, cols, ground='red'):
    X, Y = grid(w, h, kx, ky)
    img = np.tile(C[ground], (h, w, 1))
    e = 0.13
    fx, fy = (X - e) / (1 - 2 * e), (Y - e) / (1 - 2 * e)
    gx, gy = (fx * cols) % 1 * 2 - 1, (fy * rows) % 1 * 2 - 1
    odd = (np.floor(fx * cols) + np.floor(fy * rows)) % 2 == 0
    one, two = img.copy(), img.copy()
    gul(one, gx, gy, ('brown', 'blue', 'red', 'ochre', 'deep'))
    gul(two, gx, gy, ('brown', 'deep', 'sky', 'ivory', 'red'))
    img = np.where(odd[..., None], one, two)
    sx, sy = (fx * cols + 0.5) % 1 * 2 - 1, (fy * rows + 0.5) % 1 * 2 - 1
    star = np.abs(sx) + np.abs(sy)
    lay(img, C['ivory'], (star < 0.20).astype(F))
    lay(img, C['blue'], (star < 0.12).astype(F))
    for along, across, n in ((Y, X / e, 12), (Y, (1 - X) / e, 12), (X, Y / e, 11), (X, (1 - Y) / e, 11)):
        on = (across >= 0) & (across < 1) & (across <= np.minimum(np.minimum(X, 1 - X), np.minimum(Y, 1 - Y)) / e + 1e-6)
        b = img.copy()
        border(b, along, np.clip(across, 0, 1), n, 'blue', 'ochre', 'red')
        img = np.where(on[..., None], b, img)
    return img


def stripes(w, h, kx, ky):
    """Bag cloth: flat-woven stripes, some of them with small figures."""
    X, Y = grid(w, h, kx, ky)
    img = np.tile(C['red'], (h, w, 1))
    plan = [('brown', .05), ('ivory', .02), ('blue', .12), ('ivory', .02), ('red', .10), ('ochre', .03), ('deep', .10), ('ivory', .02), ('green', .07), ('ivory', .02),
            ('red', .10), ('ochre', .03), ('blue', .12), ('ivory', .02), ('deep', .10), ('brown', .08)]
    y = 0
    for i, (c, t) in enumerate(plan):
        on = (Y >= y) & (Y < y + t)
        lay(img, C[c], on.astype(F))
        if t >= 0.10:
            v = (Y - y) / t
            d = tri(X * 16 + (i % 2) * 0.5) + np.abs(v - 0.5) * 2.2
            lay(img, C['ivory' if i % 4 else 'ochre'], (on & (np.abs(d - 0.95) < 0.20)).astype(F))
            lay(img, C['ochre' if i % 4 else 'ivory'], (on & (d < 0.32)).astype(F))
        y += t
    return img


def build():
    """Returns colour, normal, and (ao, roughness, metalness)."""
    col, height, orm = np.full((SIZE, SIZE, 3), 0.3, F), np.zeros((SIZE, SIZE), F), np.ones((SIZE, SIZE, 3), F)
    orm[..., 1], orm[..., 2] = 0.95, 0

    def put(name, picture, relief, rough=0.95, metal=0.0):
        u0, v0, u1, v1 = [int(round(c * SIZE)) for c in RECT[name]]
        w, h = u1 - u0, v1 - v0
        p, r = picture(w, h), relief(w, h)
        x, y = grid(w, h)
        wear = 0.80 + 0.40 * noise(np.stack([x * 7, y * 7 * h / w, np.full_like(x, v0 + u0)], -1), 1, 5) * noise(np.stack([x * 90, y * 90 * h / w, np.zeros_like(x)], -1), 1, 6) + 0.10
        col[v0:v1, u0:u1] = p * wear[..., None]
        height[v0:v1, u0:u1] = r
        orm[v0:v1, u0:u1, 1], orm[v0:v1, u0:u1, 2] = rough, metal

    flat = lambda c: (lambda w, h: np.tile(C[c] if isinstance(c, str) else np.array(c, F), (h, w, 1)))
    grain = lambda f, d: (lambda w, h: d * noise(np.stack([grid(w, h)[0] * f, grid(w, h)[1] * f, np.zeros((h, w))], -1), 1, 2))
    put('blanket', lambda w, h: rug(w, h, 150, 170, 4, 3), lambda w, h: weave(w, h, 150, 170))
    put('carpet', lambda w, h: rug(w, h, 130, 90, 2, 4, 'deep'), lambda w, h: weave(w, h, 130, 90))
    put('bag', lambda w, h: stripes(w, h, 260, 130), lambda w, h: weave(w, h, 260, 130, 0.8))

    def roll(w, h):
        x, y = grid(w, h)
        r, a = np.hypot(x - .5, y - .5) * 2, np.arctan2(y - .5, x - .5) / 6.2832
        s = (r * 7 + a) % 1
        img = np.tile(C['deep'], (h, w, 1))
        lay(img, C['ivory'] * 0.75, ss(0.55, 0.75, s))
        return img * (0.6 + 0.4 * ss(0.0, 0.2, s))[..., None]
    put('rollend', roll, grain(60, 1))

    def quilt(w, h):
        x, y = grid(w, h)
        d = np.minimum(np.abs((x * 7 + y * 7) % 1 - .5), np.abs((x * 7 - y * 7) % 1 - .5))
        img = np.tile(C['deep'] * 1.15, (h, w, 1))
        lay(img, C['ochre'], (np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)) < 0.05).astype(F) * 0.9)
        return img * (0.55 + 0.45 * ss(0.0, 0.10, d))[..., None]
    put('pad', quilt, lambda w, h: 9 * np.sqrt(np.minimum(np.abs((grid(w, h)[0] * 7 + grid(w, h)[1] * 7) % 1 - .5), np.abs((grid(w, h)[0] * 7 - grid(w, h)[1] * 7) % 1 - .5)) * 2))

    def band(w, h):
        x, y = grid(w, h, 512, 26)
        img = np.zeros((h, w, 3), F)
        border(img, x, y, 24, 'red', 'ivory', 'blue')
        return img
    put('band', band, lambda w, h: weave(w, h, 512, 26, 0.8))

    def strap(w, h):
        x, y = grid(w, h, 512, 18)
        img = np.tile(C['brown'], (h, w, 1))
        lay(img, C['ochre'], ((np.abs(y - .5) < .22) & (tri(x * 60) > 0.5)).astype(F))
        lay(img, C['red'], (np.abs(np.abs(y - .5) - .36) < .05).astype(F))
        return img
    put('strap', strap, lambda w, h: weave(w, h, 512, 18, 0.8))

    def threads(c, tie):
        def f(w, h):
            x, y = grid(w, h)
            t = noise(np.stack([x * 34 + np.sin(y * 9) * .4, y * 1.4, np.zeros_like(x)], -1), 1, 4)
            img = C[c] * (0.45 + 0.95 * t)[..., None]
            lay(img, C[tie], ((y > 0.80) & (y < 0.88)).astype(F))
            return img
        return f
    fibre = lambda w, h: 2.0 * noise(np.stack([grid(w, h)[0] * 34, grid(w, h)[1] * 2, np.zeros((h, w))], -1), 1, 4)
    put('tassel', threads('red', 'ochre'), fibre)
    put('tasselB', threads('blue', 'ivory'), fibre)
    fluff = lambda c: (lambda w, h: C[c] * (0.5 + 1.0 * noise(np.stack([grid(w, h)[0] * 40, grid(w, h)[1] * 40, np.zeros((h, w))], -1), 1, 8))[..., None])
    put('pom', fluff('red'), grain(40, 4))
    put('pomB', fluff('ochre'), grain(40, 4))
    put('leather', flat('leather'), grain(50, 1.2), 0.62)
    put('wood', lambda w, h: C['wood'] * (0.6 + 0.7 * noise(np.stack([grid(w, h)[0] * 5, grid(w, h)[1] * 60, np.zeros((h, w))], -1), 1, 4))[..., None], grain(60, 0.7), 0.55)
    put('bronze', lambda w, h: C['bronze'] * (0.65 + 0.5 * noise(np.stack([grid(w, h)[0] * 9, grid(w, h)[1] * 9, np.zeros((h, w))], -1), 1, 4))[..., None], grain(30, 0.8), 0.36, 1.0)
    put('rope', lambda w, h: C['felt'] * (0.55 + 0.6 * tri(grid(w, h)[0] * 14 + grid(w, h)[1] * 3))[..., None], lambda w, h: 4 * tri(grid(w, h)[0] * 14 + grid(w, h)[1] * 3))
    put('sack', flat('felt'), lambda w, h: weave(w, h, 150, 75, 1.4))
    put('indigo', flat('blue'), lambda w, h: weave(w, h, 170, 85, 1.0))
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.28
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.28
    n = np.stack([-dx, -dy, np.ones_like(dx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return np.clip(col, 0, 1), n * 0.5 + 0.5, orm

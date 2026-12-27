"""Draws single leaves, stems and blades onto a tile: colour, the direction the surface faces, and coverage."""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'landscape'))
from texkit import blur, smooth  # noqa: E402


class Tile:
    """A square picture, `size` metres wide, y up, the origin at the middle of the lower edge."""

    def __init__(self, size, pixels=1024):
        self.size, self.n, self.scale = size, pixels, pixels / size
        self.color = np.zeros((pixels, pixels, 3), np.float32)
        self.normal = np.zeros((pixels, pixels, 2), np.float32)
        self.cover = np.zeros((pixels, pixels), np.float32)

    def patch(self, lo, hi):
        """Slices that cover a box given in metres, and the positions of their pixels."""
        x0, x1 = (np.clip([lo[0] - .004, hi[0] + .004], -self.size / 2, self.size / 2) + self.size / 2) * self.scale
        y0, y1 = (self.size - np.clip([hi[1] + .004, lo[1] - .004], 0, self.size)) * self.scale
        x0, x1, y0, y1 = int(x0), int(np.ceil(x1)), int(y0), int(np.ceil(y1))
        if x1 - x0 < 2 or y1 - y0 < 2:
            return None
        gy, gx = np.mgrid[y0:y1, x0:x1].astype(np.float32) + .5
        return (slice(y0, y1), slice(x0, x1)), gx / self.scale - self.size / 2, self.size - gy / self.scale

    def lay(self, where, inside, color, nx, ny, shadow=.35, reach=.006):
        """Puts a shape on top. inside: metres within its edge, negative outside, where it shades what lies below."""
        a = smooth(-.75, .75, inside * self.scale)
        dark = 1 - shadow * np.exp(-(np.clip(-inside, 0, None) / reach) ** 2)
        self.color[where] = self.color[where] * ((1 - a) * dark)[..., None] + color * a[..., None]
        self.normal[where] = self.normal[where] * (1 - a)[..., None] + np.stack([nx, ny], -1) * a[..., None]
        self.cover[where] = np.maximum(self.cover[where], a)

    def finish(self):
        """Halves the size and spreads the leaf colour into the empty part, so that small copies have no dark fringe."""
        half = lambda a: a.reshape(self.n // 2, 2, self.n // 2, 2, -1).mean((1, 3))
        cover = half(self.cover)[..., 0]
        rim = np.minimum.outer(np.minimum(np.arange(self.n // 2), np.arange(self.n // 2)[::-1]), np.full(self.n // 2, 9999))
        cover = cover * smooth(0, 5, np.minimum(rim, rim.T))
        color, weight = half(self.color * self.cover[..., None]), np.maximum(half(self.cover)[..., 0], 1e-4)
        out, total = color.copy(), half(self.cover)[..., 0].copy()
        for s in (2, 6, 18, 54, 160):
            near = blur(weight, s)
            fill = np.stack([blur(color[..., c], s) for c in range(3)], -1) / np.maximum(near, 1e-4)[..., None]
            need = np.clip(1 - total * 3, 0, 1) * np.clip(near * 60, 0, 1)
            out += fill * need[..., None]
            total += need
        rgb = np.clip(out / np.maximum(total, 1e-3)[..., None], 0, 1)
        n = half(self.normal)
        return rgb, np.concatenate([np.clip(n * .5 + .5, 0, 1), cover[..., None]], -1)


def ovate(wide, peak, tip=.85, base=.62, teeth=0, depth=.05, slant=0.0):
    """Half width of a simple leaf along its length (0..1)."""
    def outline(u, v):
        t = np.clip(u, 0, 1)
        up = np.sin(np.clip(t / peak, 0, 1) * np.pi / 2) ** base
        down = np.cos(np.clip((t - peak) / (1 - peak), 0, 1) * np.pi / 2) ** tip
        w = wide * np.where(t < peak, up, down) * (1 + slant * np.sign(v) * (1 - t))
        if teeth:
            saw = (t * teeth - np.abs(v) * teeth * .35) % 1
            w = w * (1 - depth * saw * np.clip(t * 6, 0, 1))
        return np.where((u > 0) & (u < 1), w - np.abs(v), -np.maximum(np.abs(u - .5) - .5, np.abs(v)) - 1e-4)
    return outline


def lobed(lobes, floor=.3, teeth=0, depth=.07, power=1.5):
    """A hand-shaped leaf. lobes: (angle from the midrib, length, width). Lengths are parts of the leaf's length."""
    def outline(u, v):
        r, a = np.hypot(u, v), np.arctan2(v, u)
        edge = np.full_like(r, floor) * np.where(np.abs(a) > 2.5, .55 + (np.pi - np.abs(a)) * .7, 1)
        for at, length, width in lobes:
            for side in ((1, -1) if at else (1,)):
                k = np.clip(np.cos(np.clip((a - side * at) / width, -np.pi / 2, np.pi / 2)), 0, 1)
                edge = np.maximum(edge, length * k ** power)
        if teeth:
            edge = edge * (1 - depth * np.abs(((a * teeth) % 1) * 2 - 1) - depth * .6 * ((a * teeth * 2.7) % 1))
        return edge - r
    return outline


def ribs(u, v, spacing, slope=.8, palm=()):
    """Veins: (strength 0..1, height). palm: angles of the main veins of a hand-shaped leaf."""
    total = np.zeros_like(u)
    for at in (palm or (0,)):
        for side in ((1, -1) if at else (1,)):
            c, s = np.cos(side * at), np.sin(side * at)
            along, across = u * c + v * s, v * c - u * s
            near = np.clip(1.6 - np.abs(np.arctan2(across, along)) * 5, 0, 1) if palm else 1
            main = np.exp(-(across / (.012 + .012 * np.clip(1 - along, 0, 1))) ** 2) * (along > 0)
            q = ((np.abs(across) * slope - along) / spacing + 40) % 1
            total = np.maximum(total, np.maximum(main, .55 * np.exp(-((q - .5) / .09) ** 2) * near))
    return total


def leaf(tile, base, angle, length, outline, tint, rng, roll=0.0, pitch=0.0, spacing=.11, slope=.8, palm=(), stalk=.18,
         stalk_tint=(.36, .36, .16), cup=.35, gloss=0.0, patchy=.12, shadow=.4):
    """base: where the stalk leaves the twig. angle: 0 points up, positive to the right. roll and pitch turn it out of the page."""
    d = np.array([np.sin(angle), np.cos(angle)])
    side = np.array([d[1], -d[0]])
    root = np.asarray(base) + d * stalk * length
    if stalk:
        stem(tile, [base, root], [length * .012 + .0004] * 2, stalk_tint, shadow=.2)
    fu, fv = max(.25, np.cos(pitch)), np.cos(roll)
    fv = np.sign(fv) * max(.22, abs(fv))
    reach = length * 1.15
    got = tile.patch(root - reach, root + reach)
    if got is None:
        return
    where, x, y = got
    qx, qy = x - root[0], y - root[1]
    u = (qx * d[0] + qy * d[1]) / (length * fu)
    v = (qx * side[0] + qy * side[1]) / (length * fv)
    bend = rng.uniform(-.10, .10)
    v = v - bend * u * u
    inside = outline(u, v) * length * min(fu, abs(fv))
    vein = ribs(u, v, spacing, slope, palm)
    under = fv < 0
    # the blade is folded along its midrib and quilted between the veins
    tilt_v = -np.sin(roll) + np.tanh(v * 9) * cup * (1 if not under else -1) + (vein - .3) * .10
    tilt_u = np.sin(pitch) + (u - .4) * .35 + np.sin((np.abs(v) * slope - u) / spacing * 6.283) * .10 * np.clip(1 - vein, 0, 1)
    nx, ny = d[0] * tilt_u + side[0] * tilt_v, d[1] * tilt_u + side[1] * tilt_v
    k = 1 / np.sqrt(1 + nx * nx + ny * ny)
    blot = np.sin(u * 7 + rng.uniform(0, 9)) * np.sin(v * 11 + rng.uniform(0, 9))
    c = np.asarray(tint, np.float32)[None, None] * (
        1 + patchy * blot + .10 * np.clip(u, 0, 1) - .12 * np.clip(1 - np.abs(v) * 14, 0, 1)
    )[..., None]
    c = c * (1 - .16 * np.clip(1 - inside / (length * .05), 0, 1))[..., None]
    c = c + (np.array([.52, .56, .30]) - c) * (vein * (.32 if not under else .5))[..., None]
    if under:
        c = c * .8 + np.array([.10, .11, .085])
    c = c + gloss
    tile.lay(where, inside, c, nx * k, ny * k, shadow=shadow, reach=length * .12)


def stem(tile, points, radii, tint, shadow=.3, rough=0.0, joints=0.0):
    """A round stalk through points (metres)."""
    p = np.asarray(points, float)
    r = np.broadcast_to(np.asarray(radii, float), (len(p),))
    got = tile.patch(p.min(0) - r.max(), p.max(0) + r.max())
    if got is None:
        return
    where, x, y = got
    best, across, run, total = np.full(x.shape, 9.0), np.zeros(x.shape), np.zeros(x.shape), 0.0
    nx, ny = np.zeros(x.shape), np.zeros(x.shape)
    for i in range(len(p) - 1):
        d = p[i + 1] - p[i]
        l = max(1e-6, np.hypot(*d))
        t = np.clip(((x - p[i][0]) * d[0] + (y - p[i][1]) * d[1]) / l ** 2, 0, 1)
        dist = np.hypot(x - p[i][0] - d[0] * t, y - p[i][1] - d[1] * t) - (r[i] + (r[i + 1] - r[i]) * t)
        s = ((x - p[i][0]) * d[1] - (y - p[i][1]) * d[0]) / l / max(1e-6, r[i] + (r[i + 1] - r[i]) * .5)
        hit = dist < best
        best, across = np.where(hit, dist, best), np.where(hit, s, across)
        run = np.where(hit, total + t * l, run)
        nx, ny = np.where(hit, d[1] / l, nx), np.where(hit, -d[0] / l, ny)
        total += l
    across = np.clip(across, -1, 1)
    c = np.asarray(tint)[None, None] * (1 - .25 * across ** 2)[..., None]
    if rough:
        c = c * (1 + rough * np.sin(run * 900 + across * 5) * np.sin(run * 330 + across * 3))[..., None]
    if joints:
        c = c * (1 - .35 * np.exp(-((((run / joints) % 1) - .5) / .06) ** 2))[..., None]
    tile.lay(where, -best, c, nx * across * .9, ny * across * .9, shadow=shadow, reach=.003 + r.max())


def curve(start, angle, length, bend, steps=8):
    """Points along an arc. bend: how far it turns in all, in radians."""
    p, out = np.asarray(start, float), []
    for i in range(steps + 1):
        out.append(p.copy())
        a = angle + bend * i / steps
        p = p + np.array([np.sin(a), np.cos(a)]) * length / steps
    return np.array(out)


def along(points, t):
    """Position and direction (angle from up) at t = 0..1 of a line of points."""
    f = np.clip(t, 0, 1) * (len(points) - 1)
    i = min(len(points) - 2, int(f))
    d = points[i + 1] - points[i]
    return points[i] + d * (f - i), np.arctan2(d[0], d[1])

"""Weaves the flying carpet, knot by knot, and saves its three pictures: colour, relief, and shade + roughness.

    blender --background --factory-startup --python tools/carpet/weave.py

The design follows carpets painted in Timurid miniatures: small octagons and stars tied together by straps, and a border
that plays with the shapes of Kufic letters without spelling anything. No carpet of that time has survived whole.
"""
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../camel'))
from sdf import F, fbm, noise, smoothstep
from surface import save_image

OUT = os.path.join(HERE, '../../public/textures/carpet')
KNOTS = (448, 704)                        # across and along: 1.4 by 2.2 m
SIZE = (1536, 2400)
BORDER = 88                               # knots from the edge to the field
TILE = 68
LETTER = 64                               # knots after which the border repeats


def dye(code):
    c = np.array([int(code[i:i + 2], 16) for i in (0, 2, 4)], F) / 255
    return np.where(c < 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(F)


RED, WINE, NAVY, BLUE, IVORY, OCHRE, LEAF, DARK = range(8)
DYES = np.stack([dye(c) for c in ('8c2520', '5c1519', '1b2646', '3b6186', 'dccba4', 'bd8a3c', '4c6650', '24161a')])
WARP = dye('b9a27c')


def put(picture, where, color):
    picture[where] = color if np.isscalar(color) else color[where]


def strap(picture, distance, half, color, edge=1.6):
    """A ribbon with a dark line on both sides."""
    put(picture, np.abs(distance) < half + edge, DARK)
    put(picture, np.abs(distance) < half, color)


def octagon(a, b):
    return np.maximum(np.maximum(a, b), (a + b) / np.sqrt(2))


def star(a, b):
    return np.minimum(np.maximum(a, b), (a + b) / np.sqrt(2))


def field(x, y):
    """Octagons in rows, tied to each other, with a star in each and a small lozenge between four."""
    column, row = np.floor(x / TILE), np.floor(y / TILE)
    a, b = np.abs(x - (column + 0.5) * TILE), np.abs(y - (row + 0.5) * TILE)
    far_a, far_b = TILE / 2 - a, TILE / 2 - b
    other = (column + row) % 2 > 0
    ring, inner, gap = octagon(a, b), star(a, b), far_a + far_b
    out = np.full(x.shape, RED)

    put(out, (np.minimum(a, b) < 5.2) & (ring > 26), DARK)
    put(out, (np.minimum(a, b) < 3.4) & (ring > 26), OCHRE)
    put(out, gap < 17, DARK)
    put(out, gap < 15, np.where(other, LEAF, BLUE))
    put(out, gap < 9, IVORY)
    put(out, gap < 5.5, WINE)
    put(out, ring < 28, np.where(other, WINE, NAVY))
    strap(out, ring - 26.5, 2.1, IVORY)
    # eight buds round the star
    for p, q in ((19.0, 0.0), (0.0, 19.0), (13.4, 13.4)):
        bud = np.abs(a - p) + np.abs(b - q)
        put(out, bud < 4.6, DARK)
        put(out, bud < 3.2, np.where(other, OCHRE, RED))
    strap(out, inner - 11.6, 1.3, np.where(other, BLUE, OCHRE))
    put(out, inner < 9.4, np.where(other, RED, BLUE))
    put(out, star(a, b) < 5.6, IVORY)
    put(out, octagon(a, b) < 2.8, WINE)
    return out


def stroke(t, h, points):
    """Distance to a line through points, in the strip of the border."""
    best = np.full(t.shape, 99.0, F)
    for (t0, h0), (t1, h1) in zip(points, points[1:]):
        dt, dh = t1 - t0, h1 - h0
        k = np.clip(((t - t0) * dt + (h - h0) * dh) / (dt * dt + dh * dh), 0, 1)
        best = np.minimum(best, np.maximum(np.abs(t - t0 - k * dt), np.abs(h - h0 - k * dh)))
    return best


LETTERS = (
    [(0, 9), (64, 9)],
    # two tall shafts that cross in a knot and end in split leaves
    [(8, 9), (8, 20), (18, 30), (18, 46), (23, 51)],
    [(18, 46), (13, 51)],
    [(18, 9), (18, 20), (8, 30), (8, 46), (3, 51)],
    [(8, 46), (13, 51)],
    # a low bowl between tall neighbours, and a shaft with a hooked foot
    [(29, 9), (29, 20), (38, 20), (38, 9)],
    [(33, 20), (33, 27)],
    [(49, 9), (49, 46), (44, 51)],
    [(49, 46), (54, 51)],
    [(49, 17), (57, 17), (57, 27)],
)


def letters(t, h):
    t = t % LETTER
    out = np.full(t.shape, NAVY)
    line = np.min([stroke(t, h, points) for points in LETTERS], 0)
    for at, high in ((33, 35), (33, 47), (57, 37), (42, 34)):
        bud = np.abs(t - at) + np.abs(h - high)
        put(out, bud < 4.2, RED)
        put(out, bud < 2.0, OCHRE)
    put(out, line < 3.1, DARK)
    put(out, line < 1.8, IVORY)
    return out


def guard(t, h, wide, turn):
    """A narrow stripe of slanting bands."""
    band = np.floor((t * turn + h) / 6) % 4
    out = np.choose(band.astype(int), [RED, IVORY, BLUE, OCHRE])
    put(out, (h < 1.6) | (h > wide - 1.6), DARK)
    return out


def design(x, y):
    """The dye of every knot."""
    w, l = KNOTS
    sides = np.stack([x, w - x, y, l - y])
    side, h = sides.argmin(0), sides.min(0)
    t = np.where(side < 2, y - l / 2, x - w / 2) + LETTER / 2
    out = field(x - w / 2 + TILE / 2 + TILE * 10, y - l / 2 + TILE * 10)
    for low, high, make in (
        (0, 5, lambda: np.full(x.shape, WINE)),
        (5, 16, lambda: guard(t, h - 5, 11, 1)),
        (16, 72, lambda: letters(t, h - 16)),
        (72, 83, lambda: guard(t, h - 72, 11, -1)),
        (83, BORDER, lambda: np.where(h < 85, DARK, OCHRE)),
    ):
        put(out, (h >= low) & (h < high), make())
    return out, h


def worn(p, x, y, h):
    """How much of the pile is gone, 0..1: along the edges, where people sat, and in a few old folds."""
    w, l = KNOTS
    edge = smoothstep(11, 0, h + 7 * (fbm(p, 9, 3, 3) - 0.5)) * 0.9
    seat = np.exp(-(((x - w / 2) / 105) ** 2 + ((y - l * 0.42) / 120) ** 2)) * 0.42
    folds = sum(np.exp(-((y - l * at + 9 * (fbm(p, 4, 2, 5) - 0.5)) / 3.0) ** 2) for at in (0.27, 0.5, 0.74)) * 0.55
    patches = smoothstep(0.70, 0.88, fbm(p, 9, 5, 11)) * 0.8
    return np.clip(np.maximum.reduce([edge, seat, folds, patches]) * (0.35 + 1.3 * fbm(p, 70, 2, 21)), 0, 1)


def knots():
    """Dye, brightness, wear and dust of every knot, row by row."""
    w, l = KNOTS
    y, x = np.meshgrid(np.arange(l) + 0.5, np.arange(w) + 0.5, indexing='ij')
    x, y = x.astype(F), y.astype(F)
    flat = np.zeros(x.size, F)
    p = np.stack([x.ravel() / 320, y.ravel() / 320, flat], -1)
    # rows made by hand are never quite straight
    drift = ((fbm(p, 3, 2, 1) - 0.5) * 7).reshape(l, w)
    ids, edge = design(x, np.clip(y + drift, 0.5, l - 0.5))
    # every batch of wool took the dye a little differently, which shows as bands
    row = np.stack([y.ravel() / 60, x.ravel() / 900, flat], -1)
    bands = np.stack([noise(row, 1.0, 40 + i) for i in range(len(DYES))])
    shade = np.take_along_axis(bands, ids.reshape(1, -1), 0).reshape(l, w)
    single = noise(np.stack([x.ravel(), y.ravel(), flat], -1) * 1.37, 1.0, 7).reshape(l, w)
    bare = worn(p, x.ravel(), y.ravel(), edge.ravel()).reshape(l, w)
    return ids, shade, single, bare, fbm(p, 5, 3, 31).reshape(l, w)


def main():
    w, h = SIZE
    v, u = np.meshgrid((np.arange(h, dtype=F) + 0.5) / h, (np.arange(w, dtype=F) + 0.5) / w, indexing='ij')
    x, y = u * KNOTS[0], v * KNOTS[1]
    at = y.astype(np.int32), x.astype(np.int32)
    ids, shade, knot, bare, dust = (values[at] for values in knots())
    color = DYES[ids] * (0.72 + 0.42 * shade + 0.30 * (knot - 0.5))[..., None]

    fx, fy = x - np.floor(x) - 0.5, y - np.floor(y) - 0.5
    tuft = np.clip(1 - (fx * 1.75) ** 2 - (fy * 1.9) ** 2, 0, 1)
    thread = np.cos(fx * 2 * np.pi) * 0.5 + 0.5
    base = WARP * (0.42 + 0.5 * thread)[..., None]
    color = color * (0.52 + 0.56 * tuft)[..., None]
    pile = smoothstep(0.75, 0.35, bare)
    color = color * pile[..., None] + (base * 0.8 + color * 0.2) * (1 - pile[..., None])
    color = color * (1 - 0.16 * dust[..., None]) + dye('a98d68') * (0.07 * dust[..., None])

    height = pile * (1.0 + 0.55 * tuft + 0.5 * (knot - 0.5)) + (1 - pile) * 0.35 * thread
    gy, gx = np.gradient(height)
    normal = np.stack([-gx * 1.5, -gy * 1.5, np.ones_like(gx)], -1)
    normal = normal / np.linalg.norm(normal, axis=-1, keepdims=True) * 0.5 + 0.5
    hollow = np.clip(0.55 + 0.45 * tuft * pile + 0.2 * (1 - pile), 0, 1)
    orm = np.stack([hollow, 0.86 + 0.10 * (1 - pile), np.zeros_like(hollow)], -1)

    os.makedirs(OUT, exist_ok=True)
    save_image(f'{OUT}/color.webp', srgb(color), 86)
    save_image(f'{OUT}/normal.webp', normal, 82)
    save_image(f'{OUT}/orm.webp', orm[::2, ::2], 78)


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c < 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


main()

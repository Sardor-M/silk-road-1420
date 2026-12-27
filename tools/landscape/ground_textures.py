"""
Makes the seamless ground textures as PNG files.
  blender --background --python tools/landscape/ground_textures.py -- <out folder> [names]
Every texture has a colour file and a surface file (slope x, slope y, height). See encode.mjs for the next step.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texkit import blur, cells, hollow, noise, normal_map, smooth, turn, warp as shake, window, write_png

args = sys.argv[sys.argv.index('--') + 1:]
OUT, ONLY = args[0], args[1:]
os.makedirs(OUT, exist_ok=True)


def save(name, height, mm, depth, color=None):
    write_png(f'{OUT}/{name}-surface.png', normal_map(height, mm, depth))
    if color is not None:
        write_png(f'{OUT}/{name}-color.png', color)


def stone(height, color, tint, cx, cy, r, aspect, angle, rise, rng):
    """Half-buried pebble with an uneven outline."""
    at, x, y = window(height.shape, cx, cy, r * 1.35)
    x, y = turn(x, y, angle)
    a = np.arctan2(y, x)
    lump = 1 + 0.10 * np.sin(2 * a + rng.random() * 6) + 0.07 * np.sin(3 * a + rng.random() * 6) + 0.05 * np.sin(5 * a + rng.random() * 6)
    d = np.hypot(x, y / aspect) / (r * lump)
    dome = np.sqrt(np.clip(1 - d ** 2.6, 0, 1)) * rise
    base = height[at]
    height[at] = np.where(d < 1, np.maximum(base, np.minimum(base.mean() + dome, base + dome + 0.4)), base - 0.5 * np.exp(-((d - 1.08) / 0.12) ** 2) * min(rise, 3))
    mask = smooth(1.02, 0.86, d)[..., None]
    color[at] = color[at] * (1 - mask) + np.asarray(tint) * mask


def straw(height, color, cx, cy, length, width, angle, tint, bend):
    at, x, y = window(height.shape, cx, cy, length / 2 + 2)
    x, y = turn(x, y, angle)
    d = np.abs(y - bend * (x / length) ** 2 * length)
    mask = smooth(width * 0.75, width * 0.25, d) * (np.abs(x) < length / 2)
    height[at] += mask * 1.1
    color[at] = color[at] * (1 - 0.85 * mask[..., None]) + np.asarray(tint) * 0.85 * mask[..., None]


STONES = np.array([[.46, .41, .35], [.55, .49, .41], [.38, .35, .32], [.58, .46, .35], [.50, .37, .29], [.63, .59, .52], [.33, .30, .28]])


def earth():
    """Trampled loam and dust, 4 m across."""
    n, mm = 2048, 4000 / 2048
    rng = np.random.default_rng(14)
    h = noise(rng, n, n, 1.7, 1, 40) * 4.2
    # soft dents left by thousands of feet
    for _ in range(1500):
        r = rng.uniform(28, 75) / mm
        at, x, y = window(h.shape, *(rng.random(2) * n), r * 1.6)
        x, y = turn(x, y, rng.random() * 6.3)
        d = np.hypot(x, y / rng.uniform(0.55, 0.95)) / r
        h[at] += rng.uniform(0.8, 3.4) * (0.40 * np.exp(-((d - 1.2) / 0.28) ** 2) - smooth(1.15, 0.35, d))
    h = shake(h, noise(rng, n, n, 1.5, 6, 90) * 13, noise(rng, n, n, 1.5, 6, 90) * 13)
    clods = noise(rng, n, n, 0.7, 30, 170)
    h += np.clip(clods - 0.5, 0, 3) * 2.2 * smooth(-0.6, 1.2, noise(rng, n, n, 1.6, 1, 10))
    # thin drying cracks, only where the soil is bare
    edge, _ = cells(rng, n, n, 52)
    bare = smooth(0.9, 1.9, noise(rng, n, n, 1.8, 1, 8))
    warp = noise(rng, n, n, 1.2, 8, 90) * 0.02
    crack = smooth(0.030, 0.0, np.abs(edge + warp)) * bare
    h -= crack * 1.7
    grain = noise(rng, n, n, 0.35, 120, 1000)
    h += grain * 0.42 + noise(rng, n, n, 1.0, 60, 500) * 0.55

    low, mid = noise(rng, n, n, 1.6, 1, 12), noise(rng, n, n, 1.1, 10, 160)
    dust = smooth(-1.2, 1.6, low + mid * 0.45)
    color = np.stack([0.655 + 0 * h, 0.555 + 0 * h, 0.435 + 0 * h], -1)
    color = color * (1 - dust[..., None]) + np.array([0.745, 0.655, 0.53]) * dust[..., None]
    color *= (1 + 0.045 * mid + 0.045 * grain)[..., None]
    color[..., 2] *= 1 - 0.035 * noise(rng, n, n, 1.5, 2, 30)

    for _ in range(7600):
        r = 1.7 + rng.pareto(2.1) * 1.7
        r = min(r, 13) / mm * 1.35
        tint = STONES[rng.integers(len(STONES))] * rng.uniform(0.86, 1.2)
        stone(h, color, tint, *(rng.random(2) * n), max(r, 1.5), rng.uniform(0.6, 0.95), rng.random() * 6.3, r * mm * rng.uniform(0.35, 0.7), rng)
    nest = rng.random((26, 2)) * n
    for i in range(3400):
        p = nest[rng.integers(len(nest))] + rng.normal(0, 150, 2) if i % 3 else rng.random(2) * n
        straw(h, color, *p, rng.uniform(9, 62) / mm, rng.uniform(2.6, 5.0) / mm, rng.random() * 6.3, np.array([0.86, 0.75, 0.50]) * rng.uniform(0.8, 1.12), rng.normal(0, 0.12))

    color *= (1 - np.clip(hollow(h, 5) * 0.075, -0.12, 0.42) - np.clip(hollow(h, 28) * 0.016, -0.06, 0.16))[..., None]
    save('earth', h, mm, 48, color)


def sand():
    """Wind-blown sand with small ripples, 2.4 m across. The colour is made in the shader."""
    n, mm = 1024, 2400 / 1024
    rng = np.random.default_rng(5)
    gy, gx = np.mgrid[0:n, 0:n] / n
    warp = noise(rng, n, n, 2.0, 1, 9) * 0.42 + noise(rng, n, n, 1.6, 4, 24) * 0.10
    phase = (gx * 24 + gy * 5 + warp) % 1.0
    ripple = np.where(phase < 0.68, smooth(0, 0.68, phase), 1 - smooth(0.68, 1.0, phase))
    strength = smooth(-1.4, 1.0, noise(rng, n, n, 1.8, 1, 7))
    h = blur(ripple.astype(np.float32), 1.6) * 7.5 * (0.25 + 0.75 * strength) + noise(rng, n, n, 2.0, 1, 10) * 3
    h += noise(rng, n, n, 0.3, 90, 512) * 0.42
    save('sand', h - h.mean(), mm, 40)


def pad(x, y, w, l):
    """Camel's foot seen from above: a broad heart with two toes. Returns distance to its outline, 1 at the edge."""
    left = np.hypot((x + 0.25 * w) / (0.30 * w), (y - 0.04 * l) / (0.50 * l))
    right = np.hypot((x - 0.25 * w) / (0.30 * w), (y - 0.04 * l) / (0.50 * l))
    heel = np.hypot(x / (0.46 * w), (y + 0.14 * l) / (0.36 * l))
    return np.minimum(np.minimum(left, right), heel)


def press(h, wear, cx, cy, angle, kind, depth, mm, rng):
    """Presses one foot into the ground, wiping out what was there before."""
    size = {'camel': 230, 'horse': 128, 'donkey': 84, 'person': 268}[kind]
    at, x, y = window(h.shape, cx, cy, size * 0.95 / mm)
    x, y = turn(x * mm, y * mm, angle)
    if kind == 'camel':
        d = pad(x, y, 205, 225)
        floor = -depth + depth * 0.85 * np.exp(-(x / 13) ** 2) * smooth(-30, 50, y)
        for s in (-1, 1):  # toenails
            floor = floor - depth * 0.55 * np.exp(-(((x - s * 42) / 13) ** 2 + ((y - 108) / 15) ** 2))
    elif kind in ('horse', 'donkey'):
        w = size * (0.94 if kind == 'horse' else 0.76)
        d = np.hypot(x / (w / 2), y / (size / 2))
        frog = np.exp(-(x / (w * (0.10 + 0.16 * np.clip(-y / size + 0.3, 0, 1)))) ** 2) * smooth(size * 0.22, -size * 0.1, y)
        floor = -depth * (1 - 0.55 * smooth(0.80, 0.5, d)) - depth * 0.25 * frog
    else:
        waist = 1 - 0.24 * np.exp(-((y + 18) / 42) ** 2)
        d = (np.abs(x / (46 * waist)) ** 2.4 + np.abs(y / 134) ** 2.9) ** (1 / 2.6)
        floor = -depth * (0.75 + 0.25 * np.cos((y - 70) / 60))
    inside = smooth(1.08, 0.74, d)
    rim = depth * 0.34 * np.exp(-((d - 1.20) / 0.15) ** 2) * (0.7 + 0.5 * np.sin(np.arctan2(y, x) * 2 + rng.random() * 6))
    keep = 1 - smooth(1.35, 1.0, d)
    h[at] = h[at] * keep + (floor * inside + rim) * 1.0
    wear[at] = np.maximum(wear[at] * keep, inside)


GAIT = {  # stride, half the track width, steps per stride: offset along, side
    'camel': (1650, 150, [(0, 1), (120, 1), (825, -1), (945, -1)]),
    'horse': (1500, 95, [(0, 1), (140, 1), (750, -1), (890, -1)]),
    'donkey': (900, 60, [(0, 1), (70, 1), (450, -1), (520, -1)]),
    'person': (1400, 75, [(0, 1), (700, -1)]),
}


def trail(h, wear, p, heading, kind, length, depth, mm, rng):
    stride, track, feet = GAIT[kind]
    n = h.shape[0]
    x, y, bend = *p, rng.normal(0, 0.10)
    for k in range(int(length / stride)):
        heading += bend + rng.normal(0, 0.03)
        fx, fy = np.sin(heading), np.cos(heading)
        for along, side in feet:
            a, s = (along + rng.normal(0, 22)) / mm, side * (track + rng.normal(0, 14)) / mm
            press(h, wear, (x + fx * a + fy * s) % n, (y + fy * a - fx * s) % n, -heading + side * 0.10 * (-1) + rng.normal(0, 0.06), kind, depth * rng.uniform(0.7, 1.15), mm, rng)
        x, y = x + fx * stride / mm, y + fy * stride / mm


def prints():
    """Trails of camels, horses, donkeys and people, 7 m across."""
    n, mm = 2048, 7000 / 2048
    rng = np.random.default_rng(23)
    h, wear = np.zeros((n, n), np.float32), np.zeros((n, n), np.float32)
    plan = ['person'] * 10 + ['donkey'] * 7 + ['horse'] * 8 + ['camel'] * 9 + ['person'] * 9 + ['horse', 'camel', 'donkey', 'camel', 'camel', 'person', 'person']
    for i, kind in enumerate(plan):
        heading = rng.choice([0.0, np.pi]) + rng.normal(0, 0.5)
        old = 0.45 + 0.55 * i / len(plan)
        trail(h, wear, rng.random(2) * n, heading, kind, rng.uniform(5000, 9500), {'camel': 15, 'horse': 17, 'donkey': 11, 'person': 8}[kind] * old, mm, rng)
        if i % 9 == 8:  # wind and dust soften the older tracks
            h = blur(h, 1.3) * 0.86
    h = shake(h, noise(rng, n, n, 1.3, 12, 200) * 1.3, noise(rng, n, n, 1.3, 12, 200) * 1.3)
    h += noise(rng, n, n, 0.6, 60, 700) * 0.45 * np.abs(h) ** 0.5
    save('prints', h, mm, 50)


def ruts():
    """A cart track: 3 m wide (texture x), 6 m long and seamless along its length (texture y)."""
    w, n, mmx, mmy = 1024, 2048, 3000 / 1024, 6000 / 2048
    rng = np.random.default_rng(31)
    v = np.arange(n) / n
    x = (np.arange(w) / w - 0.5)[None, :] * 3000
    h = np.zeros((n, w), np.float32)
    wave = lambda a: sum(a / k * np.sin(2 * np.pi * (k * v + rng.random())) for k in (1, 2, 3, 5))[:, None]
    for i in range(7):
        shift, depth = wave(26) + rng.normal(0, 48), rng.uniform(10, 24)
        for side in (-1, 1):
            d = np.abs(x - side * 710 - shift - wave(5))
            groove = -depth * smooth(47, 30, d) + depth * 0.42 * np.exp(-((d - 66) / 17) ** 2)
            keep = 1 - smooth(95, 44, d) * 0.8
            h = h * keep + groove
    h *= 1 + 0.16 * noise(rng, n, w, 1.3, 2, 40)
    wear = np.zeros_like(h)
    for i in range(3):
        y0, s = rng.random() * n, rng.normal(0, 110)
        for k in range(6):
            for along, side in GAIT['donkey'][2]:
                a = (k * 1000 + along * 1000 / 900 + rng.normal(0, 18)) / mmy
                press(h, wear, (w / 2 + (s + side * 62 + rng.normal(0, 14)) / mmx) % w, (y0 + a) % n, rng.normal(0, 0.1), 'donkey', 9, mmx, rng)
    h += noise(rng, n, w, 0.8, 30, 500) * 0.8
    h += np.clip(noise(rng, n, w, 0.7, 40, 200) - 0.8, 0, 3) * 2.6 * smooth(240, 40, np.abs(np.abs(x) - 710))
    h *= smooth(1490, 1150, np.abs(x))
    save('ruts', h, mmx, 90)


def brick():
    """Worn square paving bricks (26.7 cm) with sand in the joints, 3.2 m across."""
    n, mm, count = 1536, 3200 / 1536, 12
    rng = np.random.default_rng(8)
    size = n / count
    gy, gx = np.mgrid[0:n, 0:n].astype(np.float32)
    row = np.floor(gy / size).astype(int)
    shifted = gx + (row % 2) * size / 2
    col = np.floor(shifted / size).astype(int) % count
    j = lambda s: rng.normal(0, s, (count, count))[row, col]
    wob = noise(rng, n, n, 1.4, 6, 120) * 0.9
    x = (shifted % size - size / 2) + j(1.2) + wob
    y = (gy % size - size / 2) + j(1.2) + np.roll(wob, 333, 0)
    ang = j(0.012)
    x, y = x + y * ang, y - x * ang
    half = size / 2 - 2.7 + j(0.7)
    corner = 10
    q = np.hypot(np.clip(np.abs(x) - half + corner, 0, None), np.clip(np.abs(y) - half + corner, 0, None)) - corner
    inner = np.minimum(np.maximum(np.abs(x), np.abs(y)) - half, 0)
    d = np.where((np.abs(x) > half - corner) & (np.abs(y) > half - corner), q, inner)
    chips = noise(rng, n, n, 1.0, 20, 260)
    d = d + np.clip(chips - 1.0, 0, 3) * 4.2 * smooth(-16, -2, d)
    face = smooth(0.5, -4.5, d)
    level = 11 + j(2.0) + x * mm * j(0.012) + y * mm * j(0.012)
    worn = -np.exp(-(np.hypot(x, y) / (size * 0.42)) ** 2) * np.abs(j(2.2))
    pits = np.clip(noise(rng, n, n, 0.5, 60, 500) - 1.25, 0, 3) * 1.5
    split = rng.random((count, count))[row, col] < 0.16
    line = x * np.sin(j(1.5)) + y * np.cos(j(1.5)) + noise(rng, n, n, 1.6, 10, 200) * 4
    crack = split * smooth(1.6, 0.3, np.abs(line - j(12)))
    lost = rng.random((count, count))[row, col] < 0.035
    top = (level + worn - pits - crack * 5 + noise(rng, n, n, 0.7, 20, 400) * 0.35) * (1 - 0.86 * lost)
    fill = 4.2 + noise(rng, n, n, 1.7, 1, 30) * 2.6 + noise(rng, n, n, 0.4, 80, 700) * 0.5
    h = np.maximum(top * face, fill)
    sandy = smooth(-0.4, 1.8, fill - top * face + 0.4 + noise(rng, n, n, 0.9, 10, 300) * 0.5)

    hue = rng.random((count, count))[row, col][..., None]
    tone = 1 + (j(0.075) + noise(rng, n, n, 1.2, 4, 200) * 0.045 - pits * 0.05 - crack * 0.35)[..., None]
    tile = (np.array([0.690, 0.580, 0.445]) * (1 - hue) + np.array([0.625, 0.485, 0.375]) * hue) * tone
    loose = np.array([0.725, 0.63, 0.50]) * (1 + noise(rng, n, n, 0.4, 60, 700) * 0.035)[..., None]
    color = tile * (1 - sandy[..., None]) + loose * sandy[..., None]
    film = smooth(0.3, 2.0, noise(rng, n, n, 1.5, 1, 40))[..., None] * 0.55
    color = color * (1 - film) + loose * film
    color *= (1 - np.clip(hollow(h, 4) * 0.05, -0.06, 0.35))[..., None]
    save('brick', h - 8, mm, 40, color)


def track():
    """One camel print on its own, 34 cm across, for the trail the rider leaves. Alpha is where it covers the ground."""
    n, mm = 256, 340 / 256
    rng = np.random.default_rng(2)
    h, wear = np.zeros((n, n), np.float32), np.zeros((n, n), np.float32)
    press(h, wear, n / 2, n / 2, np.pi, 'camel', 16, mm, rng)
    h = shake(h, noise(rng, n, n, 1.4, 3, 40) * 1.6, noise(rng, n, n, 1.4, 3, 40) * 1.6)
    gy, gx = (np.mgrid[0:n, 0:n] - n / 2) * mm
    cover = smooth(1.42, 1.12, pad(gx, -gy, 205, 225)) * smooth(168, 140, np.maximum(np.abs(gx), np.abs(gy)))
    write_png(f'{OUT}/track-surface.png', np.dstack([normal_map(h + noise(rng, n, n, 0.6, 10, 120) * 0.4, mm, 50), cover]))


for job in (track, earth, sand, prints, ruts, brick):
    if not ONLY or job.__name__ in ONLY:
        job()
        print('made', job.__name__, flush=True)

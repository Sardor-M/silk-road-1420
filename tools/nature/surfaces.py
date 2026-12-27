"""
Makes the bark and the ground, one seamless square under the other: colour, and slope with height.
  blender --background --factory-startup --python tools/nature/surfaces.py -- <out folder> [bark|ground] [tile ...]
  node tools/nature/encode.mjs <out folder>
The order of each list is the order in src/nature/tiles.js. Heights are in millimetres.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'landscape'))
from texkit import blur, cells, hollow, noise, normal_map, smooth, turn, warp, window, write_png  # noqa: E402

mix = lambda a, b, k: np.asarray(a) * (1 - k[..., None]) + np.asarray(b) * k[..., None]


def finish(color, height, mm, depth):
    return np.clip(color, 0, 1), normal_map(height - height.mean(), mm, depth)


# ---- bark: 512 pixels are half a metre, y runs up the trunk

N, MM = 512, 500 / 512


def furrowed(seed, count, tall, deep, ridge_tint, gap_tint, blotch, plates=.35):
    """Long ridges that split and join, cut across here and there."""
    rng = np.random.default_rng(seed)
    x = np.mgrid[0:N, 0:N][1] / N
    sway = noise(rng, N, N, 1.8, 1, 24, stretch=(1, tall)) * .058
    phase = (x + sway) * count
    ridge = 1 - np.abs((phase % 1) - .5) * 2
    second = 1 - np.abs(((phase * 2 + noise(rng, N, N, 1.6, 1, 16, stretch=(1, tall)) * .3) % 1) - .5) * 2
    cross = smooth(.1, 1.0, noise(rng, N, N, 1.0, 3, 40, stretch=(.55, 2.2)))
    h = smooth(.10, .62, ridge) * (1 - .45 * smooth(.35, 0, second)) * (1 - plates * cross)
    fine = noise(rng, N, N, .8, 8, 200, stretch=(1, 3))
    height = deep * h + .55 * fine * (.4 + h) + 1.2 * noise(rng, N, N, 1.6, 1, 12)
    k = smooth(-.1, .9, h + .12 * fine)
    color = mix(gap_tint, ridge_tint, k) * (1 + .10 * fine + .10 * noise(rng, N, N, 1.5, 1, 20))[..., None]
    lichen = smooth(1.0, 1.9, noise(rng, N, N, 1.4, 2, 60)) * k
    return finish(mix(color, blotch, lichen * .55), height, MM, deep * 2.6)


def poplar_bark():
    rng = np.random.default_rng(21)
    skin = noise(rng, N, N, 1.6, 1, 30, stretch=(.7, 1.6))
    color = mix((.50, .50, .42), (.62, .61, .52), smooth(-1, 1, skin))
    height = 1.0 * skin
    for _ in range(46):                                    # dark diamonds, in rows
        w, t = rng.uniform(5, 13), rng.uniform(.5, .9)
        at, x, y = window((N, N), rng.integers(N), rng.integers(N), w * 2)
        d = smooth(1.1, .5, np.abs(x) / w + np.abs(y) / (w * t))
        color[at] = mix(color[at], (.17, .15, .13), d * .85)
        height[at] += 1.6 * d - 3.2 * smooth(1.0, 0, np.abs(x) / w + np.abs(y) / (w * t) * 2.5)
    crack = np.abs(noise(rng, N, N, 1.8, 1, 20, stretch=(1, 3.5)))
    k = smooth(.07, .0, crack) * smooth(-.2, .8, noise(rng, N, N, 1.8, 1, 4))
    color = mix(color, (.20, .175, .15), k * .8)
    fine = noise(rng, N, N, .7, 20, 220, stretch=(.5, 1))
    return finish(color * (1 + .07 * fine)[..., None], height - 4 * k + .25 * fine, MM, 16)


def apricot_bark():
    rng = np.random.default_rng(34)
    edge, ident = cells(rng, N, N, 9)
    bump = noise(rng, N, N, 1.4, 2, 60, stretch=(1, 3.5)) * 13
    edge, tone = warp(edge, bump, bump.T), warp(rng.random(400)[ident].astype(np.float32), bump, bump.T)
    k = smooth(.02, .22, edge)
    fine = noise(rng, N, N, .8, 8, 200, stretch=(.8, 1.8))
    rings = np.sin(np.mgrid[0:N, 0:N][0] / N * 6.283 * 22 + noise(rng, N, N, 1.8, 1, 12) * 2.5)
    color = mix((.150, .115, .095), (.33, .255, .21), k) * (.82 + .36 * tone + .09 * fine + .06 * rings)[..., None]
    return finish(color, 5 * k + .7 * fine + .5 * rings * k + tone * 1.6, MM, 16)


def plane_bark():
    rng = np.random.default_rng(55)
    color = np.full((N, N, 3), (.50, .48, .37))
    height = np.zeros((N, N))
    for tint, share, seed in (((.45, .43, .33), .1, 1), ((.56, .53, .41), .5, 2), ((.40, .37, .29), .9, 3), ((.64, .61, .49), 1.1, 4)):
        f = noise(np.random.default_rng(seed * 7), N, N, 1.55, 2, 40, stretch=(1, 1.35))
        k = smooth(share - .03, share + .03, f)
        color = mix(color, tint, k)
        height -= k * 1.3
    fine = noise(rng, N, N, .8, 10, 200)
    return finish(color * (1 + .06 * fine)[..., None], height + .3 * fine, MM, 12)


def stone_skin():
    rng = np.random.default_rng(61)
    broad, grain = noise(rng, N, N, 1.6, 1, 30), noise(rng, N, N, .6, 20, 256)
    pits = smooth(1.2, 2.2, noise(rng, N, N, .9, 12, 90))
    vein = smooth(.05, 0, np.abs(noise(rng, N, N, 1.9, 1, 14))) * .5
    color = mix((.46, .43, .385), (.58, .545, .48), smooth(-1.2, 1.2, broad)) * (1 + .10 * grain - .22 * pits)[..., None]
    return finish(mix(color, (.68, .65, .58), vein), 2.2 * broad + .55 * grain - 2.6 * pits, MM, 20)


def dung_skin():
    rng = np.random.default_rng(62)
    lump, fibre = noise(rng, N, N, 1.3, 3, 60), noise(rng, N, N, .8, 20, 256, stretch=(.35, 1.4))
    color = mix((.215, .165, .095), (.400, .315, .180), smooth(-1.0, 1.6, lump + .6 * fibre))
    return finish(color * (1 + .13 * fibre)[..., None], 2.6 * lump + 1.1 * fibre, MM, 20)


BARK = {
    'elm': lambda: furrowed(4, 8, 2.6, 11, (.40, .345, .275), (.125, .100, .080), (.50, .50, .38), plates=.55),
    'mulberry': lambda: furrowed(9, 6, 3.2, 9, (.44, .325, .225), (.185, .125, .080), (.52, .44, .30), plates=.4),
    'poplar': poplar_bark,
    'willow': lambda: furrowed(14, 7, 2.6, 14, (.38, .33, .25), (.110, .090, .070), (.44, .47, .30), plates=.5),
    'apricot': apricot_bark,
    'plane': plane_bark,
    'juniper': lambda: furrowed(27, 17, 7, 6, (.43, .325, .255), (.170, .105, .075), (.50, .46, .40), plates=.08),
    'saxaul': lambda: furrowed(31, 9, 6, 9, (.56, .52, .45), (.235, .205, .170), (.62, .60, .54), plates=.12),
    'stone': stone_skin,
    'dung': dung_skin,
}

# ---- ground: 1024 pixels

M = 1024
LOESS, DARK, PALE = (.520, .405, .285), (.385, .290, .200), (.630, .515, .385)


def stones(
    rng, height, color, count, small, large, mm, sunk=.45,
    tints=((.47, .43, .38), (.55, .50, .43), (.42, .37, .32), (.58, .49, .40), (.40, .365, .325)),
):
    """Presses rounded, broken stones into the ground. Sizes are radii in millimetres."""
    for _ in range(count):
        r = small * (large / small) ** (rng.random() ** 2.6) / mm
        at, x, y = window((M, M), rng.uniform(0, M), rng.uniform(0, M), r * 2.2)
        x, y = turn(x, y, rng.uniform(0, 6.3))
        a = np.arctan2(y, x)
        wave = sum(rng.uniform(-.09, .09) * np.cos(a * k + rng.uniform(0, 6)) for k in (2, 3, 4, 5))
        d = np.hypot(x / rng.uniform(.95, 1.35), y / rng.uniform(.70, .95)) / r + wave
        facet = np.minimum(1, 1.08 - .10 * np.abs(np.cos(a * rng.integers(2, 4) + rng.uniform(0, 6))))
        dome = np.sqrt(np.clip(1 - np.clip(d, 0, 1) ** 2, 0, 1)) * facet
        top = r * mm * rng.uniform(.45, .8)
        h = height[at] - 1.5 * np.exp(-((d - 1.05) / .22) ** 2) * min(1, r * mm / 6)
        stone = height[at].mean() + top * (dome - sunk)
        k = smooth(1.02, .94, d) * (stone > h - .4)
        height[at] = h * (1 - k) + np.maximum(stone, h) * k
        tint = np.array(tints[rng.integers(len(tints))]) * rng.uniform(.85, 1.2)
        dusty = np.clip(.45 - dome * .45, 0, 1)
        color[at] = mix(color[at], mix(np.ones(d.shape + (3,)) * tint, PALE, dusty), k)
        color[at] *= (1 - .30 * np.exp(-((d - 1.03) / .13) ** 2))[..., None]


def strokes(rng, height, color, count, long, wide, mm, tints, lift=1.4):
    """Straws and stalks lying about. Sizes in millimetres."""
    for _ in range(count):
        l, w = rng.uniform(*long) / mm, rng.uniform(*wide) / mm
        at, x, y = window((M, M), rng.uniform(0, M), rng.uniform(0, M), l * .6)
        x, y = turn(x, y, rng.uniform(0, 6.3))
        y = y + rng.uniform(-.25, .25) * x * x / l
        k = smooth(w * .5 + .7, w * .5 - .5, np.abs(y)) * smooth(l * .5, l * .5 - 2, np.abs(x))
        bury = rng.uniform(.25, 1)
        dark = np.exp(-(np.clip(np.abs(y) - w * .5, 0, None) / 1.6) ** 2) * (np.abs(x) < l * .5) * (1 - k)
        color[at] *= (1 - .28 * dark * bury)[..., None]
        color[at] = mix(color[at], np.array(tints[rng.integers(len(tints))]) * rng.uniform(.8, 1.2), k * bury)
        height[at] += k * lift * bury


def soil(rng, mm, rough=1.0, tint=LOESS, seed_lo=1):
    """Fine trodden loess: broad swells, crumbs, dust in the hollows."""
    broad, mid, fine = noise(rng, M, M, 1.9, seed_lo, 14), noise(rng, M, M, 1.3, 10, 120), noise(rng, M, M, .55, 60, 500)
    height = rough * (2.6 * broad + .85 * mid + .32 * fine)
    crumbs = smooth(1.1, 2.4, noise(rng, M, M, .35, 70, 260))
    height += crumbs * 1.6 * rough
    low = np.clip(hollow(height, 14 / mm) / 4, -1, 1)
    color = np.asarray(tint)[None, None] * (1 + .055 * mid + .05 * fine + .05 * broad)[..., None]
    color = mix(color, PALE, np.clip(low * .55 + .12, 0, 1))
    color = mix(color, DARK, crumbs * .22)
    return height, color


def earth():
    rng, mm = np.random.default_rng(101), 1.56
    height, color = soil(rng, mm)
    for _ in range(26):                                    # hairline cracks
        p, a = rng.uniform(0, M, 2), rng.uniform(0, 6.3)
        for _ in range(rng.integers(30, 120)):
            at, x, y = window((M, M), *p, 4)
            k = smooth(1.7, .4, np.hypot(x, y))
            height[at] -= k * 1.0
            color[at] *= (1 - .20 * k)[..., None]
            a += rng.normal(0, .35)
            p = p + np.array([np.cos(a), np.sin(a)]) * 2
    stones(rng, height, color, 1500, 1.0, 9, mm)
    strokes(rng, height, color, 150, (12, 45), (1.2, 2.6), mm, [(.70, .58, .36), (.60, .48, .29)], .9)
    return finish(color, height, mm, 36)


def dust():
    rng, mm = np.random.default_rng(102), 1.56
    swell, soft = noise(rng, M, M, 2.2, 1, 12), noise(rng, M, M, 1.7, 6, 70)
    height = 5.0 * swell + 1.5 * soft + .16 * noise(rng, M, M, .4, 80, 500)
    for _ in range(170):                                   # dimples of drops and toes, soft little clods
        r = rng.uniform(3, 15) / mm
        at, x, y = window((M, M), rng.uniform(0, M), rng.uniform(0, M), r * 2.4)
        d = np.hypot(x, y * rng.uniform(.7, 1.3)) / r
        height[at] += (np.exp(-((d - 1.1) / .4) ** 2) * .5 - np.exp(-(d / .7) ** 2)) * r * mm * .16
    color = np.array((.640, .520, .385))[None, None] * (1 + .035 * soft + .045 * noise(rng, M, M, .4, 60, 500))[..., None]
    color *= (1 - .06 * np.clip(hollow(height, 10) / 3, -1, 1))[..., None]
    stones(rng, height, color, 260, .9, 5, mm, sunk=.5)
    return finish(color, height, mm, 40)


def gravel():
    rng, mm = np.random.default_rng(103), 1.56
    height, color = soil(rng, mm, tint=(.470, .375, .275))
    stones(rng, height, color, 5200, 1.6, 7, mm, sunk=.35)
    stones(rng, height, color, 620, 7, 30, mm, sunk=.42)
    return finish(color, height, mm, 56)


def litter():
    rng, mm = np.random.default_rng(104), 1.56
    height, color = soil(rng, mm, tint=(.400, .305, .205))
    dung = smooth(.2, 1.3, noise(rng, M, M, 1.5, 2, 26))
    crumb = noise(rng, M, M, .7, 30, 240)
    height += dung * (2.6 + 1.6 * crumb)
    color = mix(color, np.array((.285, .220, .130))[None, None] * (1 + .22 * crumb)[..., None], dung * .85)
    straw = [(.720, .600, .350), (.640, .520, .290), (.560, .440, .250), (.480, .370, .220)]
    strokes(rng, height, color, 2600, (6, 28), (.9, 2.0), mm, straw, .8)
    strokes(rng, height, color, 620, (30, 110), (1.8, 3.4), mm, straw, 1.8)
    stones(rng, height, color, 240, 1.2, 8, mm)
    return finish(color, height, mm, 40)


def mud():
    """Dried mud: plates that curl up at their edges."""
    rng, mm = np.random.default_rng(105), 1.56
    edge, ident = cells(rng, M, M, 13)
    fine_edge, _ = cells(rng, M, M, 34)
    shake = noise(rng, M, M, 1.5, 2, 60) * 9
    edge, fine_edge = warp(edge, shake, shake.T), warp(fine_edge, shake * .5, shake.T * .5)
    lift = warp(rng.random(400)[ident].astype(np.float32), shake, shake.T)
    gap, small = smooth(.075, .015, edge), smooth(.06, .01, fine_edge) * .4
    skin = noise(rng, M, M, .8, 20, 300)
    height = 3.2 * np.exp(-(edge / .20) ** 2) * (1 - gap) + 2.2 * lift - 11 * gap - 2.5 * small + .18 * skin
    color = np.array((.560, .455, .335))[None, None] * (1 + .10 * (lift - .5) + .035 * skin)[..., None]
    color = mix(color, (.215, .160, .110), np.clip(gap + small * .7, 0, 1) * .85)
    stones(rng, height, color, 160, 1.2, 6, mm)
    return finish(color, height, mm, 40)


def grit():
    """Grains and crumbs for the last metre before the eye. 0.3 m wide."""
    rng, mm = np.random.default_rng(106), .30
    height, color = soil(rng, mm, rough=.35)
    color = np.ones((M, M, 3)) * .5 * (1 + .10 * noise(rng, M, M, .5, 40, 500))[..., None]
    grey = ((.52, .50, .47), (.42, .39, .36), (.60, .56, .50), (.47, .41, .35), (.66, .63, .58))
    stones(rng, height, color, 3800, .35, 1.2, mm, sunk=.25, tints=grey)
    stones(rng, height, color, 420, 1.2, 3.4, mm, sunk=.35, tints=grey)
    return finish(color, height, mm, 9)


def sand():
    rng, mm = np.random.default_rng(107), 1.56
    gy, gx = np.mgrid[0:M, 0:M] / M
    phase = gy * 17 + gx * 2 + noise(rng, M, M, 2.0, 1, 10) * .75
    t = phase % 1
    wave = np.where(t < .7, t / .7, (1 - t) / .3)
    height = 8 * blur(wave.astype(np.float32), 2.5) * (
        .75 + .25 * smooth(-1.5, .5, noise(rng, M, M, 2, 1, 6))
    ) + .22 * noise(rng, M, M, .3, 100, 500)
    color = np.array((.700, .560, .395))[None, None] * (.93 + .012 * height + .05 * noise(rng, M, M, .3, 80, 500))[..., None]
    return finish(color, height, mm, 30)


def turf():
    """Soil with roots, moss and short dead grass, for under living grass."""
    rng, mm = np.random.default_rng(108), 1.56
    height, color = soil(rng, mm, tint=(.330, .270, .175))
    moss = smooth(-.1, 1.0, noise(rng, M, M, 1.4, 3, 60))
    height += moss * 3
    color = mix(color, (.300, .335, .140), moss * .6)
    strokes(
        rng, height, color, 5200, (10, 40), (1.0, 2.2), mm,
        [(.450, .450, .200), (.560, .500, .290), (.360, .400, .150), (.500, .410, .240), (.300, .350, .120)], 1.7,
    )
    stones(rng, height, color, 200, 1.5, 9, mm)
    return finish(color, height, mm, 40)


SET = {'bark': 'plants-b', 'ground': 'ground'}
GROUND = {'earth': earth, 'dust': dust, 'gravel': gravel, 'litter': litter, 'mud': mud, 'grit': grit, 'sand': sand, 'turf': turf}

if __name__ == '__main__':
    out, *names = sys.argv[sys.argv.index('--') + 1:]
    os.makedirs(out, exist_ok=True)
    for kind, tiles in (('bark', BARK), ('ground', GROUND)):
        for number, (name, make) in enumerate(tiles.items()):
            if not names or kind in names or name in names:
                color, surface = make()
                if kind == 'bark':                         # like the leaves: where the surface faces, y up
                    surface[..., 0] = 1 - surface[..., 0]
                write_png(f'{out}/{SET[kind]}-{number:02d}-color.png', color)
                write_png(f'{out}/{SET[kind]}-{number:02d}-surface.png', surface)
                print(kind, name, f'height {surface[..., 2].min():.2f} to {surface[..., 2].max():.2f}', flush=True)

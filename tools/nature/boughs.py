"""Whole boughs with leaves at their true size, for crowns that are more than a few steps away."""
import numpy as np

from leaf import Tile, along, curve, stem

BARK = (.27, .21, .155)


def _long(line):
    return np.hypot(*np.diff(line, axis=0).T).sum()


def _round(tile, strength):
    """Turns the leaves at the rim outward, so that light runs over a bough as over a small hill."""
    half = tile.size / 2
    y, x = np.mgrid[0:tile.n, 0:tile.n].astype(np.float32) / tile.scale
    tile.normal[..., 0] += (x - half) / half * strength * tile.cover
    tile.normal[..., 1] += (half - y) / half * strength * tile.cover


def match(tile, like):
    """Gives a tile the mean colour of another one, or the crown would change colour where one replaces the other."""
    mean = lambda t: (t.color * t.cover[..., None]).sum((0, 1)) / t.cover.sum()
    tile.color *= mean(like) / mean(tile)
    return tile


def bough(seed, size, draw, step, shoots=9, twigs=5, open_angle=.95, bare=.12, bend=.35, narrow=1.0):
    """
    One limb with shoots and twigs. draw(tile, at, angle, tone) puts one leaf. Some twigs stay bare and some shoots are
    short: sky must show between them, and no two edges may line up.
    """
    rng, tile = np.random.default_rng(seed), Tile(size)
    main = curve((0, 0), rng.uniform(-.12, .12), size * .84, rng.uniform(-bend, bend), 12)
    lines = [(main, .0075, .45)]
    for i in range(shoots):
        t = .10 + .84 * (i + rng.uniform(-.3, .3)) / shoots
        at, a = along(main, t)
        side = 1 if i % 2 else -1
        long = size * narrow * rng.uniform(.26, .56) * (1.1 - .5 * t)
        shoot = curve(at, a + side * rng.uniform(.6, 1.15), long, -side * rng.uniform(.1, .7), 9)
        lines.append((shoot, .0042, .25))
        for k in range(twigs):
            root, b = along(shoot, .18 + .80 * k / twigs)
            turn = (1 if k % 2 else -1) * rng.uniform(.5, 1.0)
            lines.append((curve(root, b + turn, long * rng.uniform(.22, .46), rng.uniform(-.5, .5), 6), .0022, .05))
    jobs = []
    for line, radius, first in lines:
        layer = rng.random()
        jobs.append((layer * .6 - .2, 'wood', line, radius))
        if radius < .003 and rng.random() < bare:
            continue
        count = max(3, int(_long(line) / step))
        for k in range(count + 1):
            at, a = along(line, first + (1 - first) * k / count)
            side = 0 if k == count else (1 if k % 2 else -1)
            turn = a + side * open_angle * rng.uniform(.6, 1.3) + rng.normal(0, .2)
            jobs.append((layer * .7 + rng.random() * .5, 'leaf', at, turn))
    jobs.sort(key=lambda j: j[0])
    for order, kind, a, b in jobs:
        if kind == 'wood':
            stem(tile, a, np.linspace(b, b * .4, len(a)), BARK, rough=.15)
        elif abs(a[0]) < size * .455 and .02 * size < a[1] < size * .95:
            draw(tile, a, b, .72 + .38 * min(1, max(0, order)), rng)
    _round(tile, .45)
    return tile


def curtain(seed, size, draw, step, whips=34):
    """Whips that spring from one limb end, bend over and hang down, all of different length."""
    rng, tile = np.random.default_rng(seed), Tile(size)
    jobs = []
    for i in range(whips):
        out = rng.uniform(-1, 1)
        start = np.array([out * size * .16, size * (.80 + .08 * rng.random())])
        rise = curve(start, out * 1.0, size * .10 * (.6 + abs(out)), out * 1.1, 5)
        tip = rise[-1]
        long = size * rng.uniform(.25, .80) * (1 - .3 * abs(out))
        fall = curve(tip, np.pi - out * .5, long, out * .45 + rng.uniform(-.15, .15), 16)
        line = np.concatenate([rise, fall[1:]])
        layer = rng.random()
        jobs.append((layer, 'wood', line, .0024))
        count = int(_long(line) / step)
        for k in range(count):
            p, a = along(line, .12 + .88 * k / count)
            jobs.append((layer + rng.random() * .3, 'leaf', p, a + (1 if k % 2 else -1) * rng.uniform(.2, .8)))
    for order, kind, a, b in sorted(jobs, key=lambda j: j[0]):
        if kind == 'wood':
            stem(tile, a, np.linspace(b, b * .5, len(a)), (.40, .36, .16))
        elif a[1] > size * .03 and abs(a[0]) < size * .47:
            draw(tile, a, b, .72 + .30 * min(1, max(0, order)), rng)
    return tile

"""
Makes the pictures of leaves, twigs, blades and feathers, one square tile under the other.
  blender --background --factory-startup --python tools/nature/foliage.py -- <out folder> [tile ...]
  node tools/nature/encode.mjs <out folder>
The order of TILES is the order in src/nature/tiles.js.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boughs import bough, curtain, match  # noqa: E402
from leaf import Tile, along, curve, leaf, lobed, ovate, stem  # noqa: E402
from texkit import write_png  # noqa: E402

BARK = (.27, .21, .155)


def shade(rng, tints, spread=.24):
    a, b = rng.choice(len(tints), 2)
    k = rng.random()
    return (np.array(tints[a]) * k + np.array(tints[b]) * (1 - k)) * rng.uniform(1 - spread, 1 + spread)


def spray(seed, size, shape, tints, leaf_length, shoots, step, open_angle=.95, loose=.45, lean=.75, bend=.3, **look):
    """
    A flat fan of shoots with leaves left and right by turns, the stalk at the bottom. Sky must show between the shoots:
    a closed fan looks like a shield when many of them make a crown.
    """
    rng = np.random.default_rng(seed)
    tile = Tile(size)
    room = 1 - 1.5 * leaf_length / size
    main = curve((0, 0), rng.uniform(-.1, .1), size * room, rng.uniform(-bend, bend))
    lines = [(main, .0030)]
    for i in range(shoots):
        at, a = along(main, .14 + .70 * i / shoots)
        side = 1 if i % 2 else -1
        long = size * room * rng.uniform(.34, .62) * (1.05 - .45 * i / shoots)
        lines.append((curve(at, a + side * rng.uniform(.65, 1.05), long, -side * rng.uniform(.1, .5)), .0018))
    jobs = []
    for line, r in lines:
        jobs.append((-1, 'stem', line, r))
        long = np.hypot(*np.diff(line, axis=0).T).sum()
        count = max(3, int(long / step))
        first = .22 if r > .002 else .06
        for k in range(count + 1):
            t = first + (1 - first) * k / count
            at, a = along(line, t)
            side = 0 if k == count else (1 if k % 2 else -1)
            turn = a + side * open_angle * rng.uniform(.75, 1.2) + rng.normal(0, .12)
            jobs.append((rng.random() + t * .3, 'leaf', at, (turn, leaf_length * rng.uniform(.5, 1.12) * (1 if t < .85 else .8))))
    jobs.sort(key=lambda j: j[0])
    for _, kind, a, b in jobs:
        if kind == 'stem':
            stem(tile, a, np.linspace(b, b * .4, len(a)), BARK, rough=.15)
        else:
            roll = rng.normal(0, lean) + (np.pi if rng.random() < .10 else 0)
            if abs(a[0] + np.sin(b[0]) * b[1] * 1.25) > size * .49:
                continue
            leaf(tile, a, b[0], b[1], shape(), shade(rng, tints), rng, roll=roll, pitch=rng.normal(0, loose), **look)
    return tile


ELM = [(.255, .345, .115), (.315, .400, .135), (.205, .290, .095), (.385, .430, .155)]
MULBERRY = [(.290, .400, .110), (.360, .465, .140), (.235, .335, .095), (.440, .480, .155)]
POPLAR = [(.270, .365, .135), (.335, .430, .170), (.225, .310, .115)]
WILLOW = [(.330, .410, .180), (.405, .475, .220), (.275, .350, .150)]
APRICOT = [(.285, .385, .120), (.360, .440, .140), (.420, .420, .130), (.240, .330, .100)]
PLANE = [(.335, .420, .135), (.400, .480, .160), (.280, .365, .115)]
REED = [(.330, .400, .150), (.400, .455, .190), (.270, .340, .120), (.470, .470, .220)]
STRAW = [(.600, .500, .290), (.520, .420, .230)]
VINE = [(.300, .400, .115), (.370, .465, .140), (.245, .340, .095), (.430, .455, .150)]


def elm(seed):
    return spray(
        seed, .44, lambda: ovate(.27, .42, tip=.9, teeth=17, depth=.10, slant=.12), ELM, .047, 9, .0235, spacing=.085, slope=.7,
        stalk=.10,
    )


def mulberry(seed):
    rng = np.random.default_rng(seed)
    plain = ovate(.42, .30, tip=.95, base=.42, teeth=13, depth=.09)
    split = lobed([(0, 1.0, .75), (.95, .72, .55)], floor=.40, teeth=5, depth=.06)
    return spray(
        seed, .60, lambda: split if rng.random() < .22 else plain, MULBERRY, .088, 7, .056, spacing=.15, slope=.75, stalk=.26,
        stalk_tint=(.42, .42, .20), cup=.42, gloss=.012,
    )


def poplar(seed):
    return spray(
        seed, .44, lambda: ovate(.40, .27, tip=1.05, base=.55, teeth=16, depth=.05), POPLAR, .054, 8, .034, open_angle=1.15, lean=.7,
        spacing=.13, slope=.6, stalk=.55, stalk_tint=(.46, .44, .20),
    )


def apricot(seed):
    return spray(
        seed, .44, lambda: ovate(.43, .42, tip=.62, base=.5, teeth=15, depth=.05), APRICOT, .060, 7, .038, spacing=.14, slope=.6,
        stalk=.38, stalk_tint=(.52, .25, .15), cup=.5,
    )


def plane(seed):
    shape = lobed([(0, 1.0, .62), (.82, .92, .55), (1.62, .66, .5)], floor=.34, teeth=2.1, depth=.10, power=1.1)
    return spray(
        seed, .80, lambda: shape, PLANE, .130, 6, .092, open_angle=1.0, spacing=.16, slope=.75, palm=(0, .82, 1.62), stalk=.34,
        stalk_tint=(.48, .46, .22), cup=.15,
    )


def willow(seed):
    """Hanging whips: the stalks are at the top of the tile."""
    rng = np.random.default_rng(seed)
    tile, shape = Tile(1.25), ovate(.085, .35, tip=1.0, base=.7)
    jobs = []
    for i in range(13):
        x = (i - 6) * .088 + rng.normal(0, .012)
        line = curve((x, 1.25), np.pi + rng.uniform(-.05, .05), rng.uniform(.75, 1.22), rng.uniform(-.12, .12), 18)
        order = rng.random()
        jobs.append((order, line, None))
        for k in range(44):
            jobs.append((order + rng.random() * .3, line, k / 44))
    for _, line, t in sorted(jobs, key=lambda j: j[0]):
        if t is None:
            stem(tile, line, np.linspace(.0016, .0007, len(line)), (.44, .40, .16))
            continue
        at, a = along(line, .02 + t * .98)
        side = 1 if round(t * 44) % 2 else -1
        leaf(
            tile, at, a + side * rng.uniform(.25, .75), rng.uniform(.070, .115), shape, shade(rng, WILLOW), rng, roll=rng.normal(0, .8),
            pitch=rng.normal(0, .3), spacing=.08, stalk=.06, cup=.3,
        )
    return tile


def juniper(seed):
    """Archa: slim plumes of scale leaves, blue-green, with a few berries."""
    rng = np.random.default_rng(seed)
    tile = Tile(.34)
    tints = [(.185, .255, .150), (.230, .300, .175), (.150, .215, .130), (.275, .330, .200)]
    for i in range(9):
        turn = (i - 4) * .17 + rng.normal(0, .08)
        plume = curve((rng.normal(0, .010), 0), turn, .32 * rng.uniform(.55, 1) * (1 - .05 * abs(i - 4)), rng.uniform(-.5, .5), 9)
        stem(tile, plume, np.linspace(.0022, .001, len(plume)), (.30, .22, .14))
        tint, count = shade(rng, tints), 30
        for k in range(count):
            t = .18 + .82 * k / count
            at, a = along(plume, t)
            long = rng.uniform(.016, .034) * (1.15 - .6 * t)
            cord = curve(at, a + (1 if k % 2 else -1) * rng.uniform(.35, .8), long, rng.uniform(-.4, .4), 4)
            stem(tile, cord, np.linspace(.0021, .0011, len(cord)), tint * rng.uniform(1.05, 1.45), shadow=.15, joints=.0045)
    for _ in range(9):
        p = np.array([rng.normal(0, .06), rng.uniform(.10, .26)])
        stem(tile, [p, p + .0005], .0040, (.28, .30, .36), shadow=.5)
    return tile


def saxaul(seed):
    """Drooping green twigs without leaves, jointed like straw."""
    rng = np.random.default_rng(seed)
    tile = Tile(.46)
    tints = [(.360, .390, .215), (.420, .430, .250), (.300, .335, .185), (.470, .440, .270)]
    for i in range(8):
        a = (i - 3.5) * .28 + rng.normal(0, .08)
        wood = curve((rng.normal(0, .01), 0), a, rng.uniform(.18, .34), rng.uniform(-.5, .5))
        stem(tile, wood, np.linspace(.0040, .0016, len(wood)), (.52, .46, .36), rough=.2)
        for k in range(22):
            at, b = along(wood, .15 + .85 * rng.random())
            twig = curve(at, b + rng.normal(0, .6), rng.uniform(.07, .17), rng.uniform(-.7, .7), 7)
            stem(tile, twig, np.linspace(.0013, .0007, len(twig)), shade(rng, tints), joints=.014, shadow=.22)
    return tile


def leaves(shape, tints, length, lean=.75, **look):
    """One leaf of a bough. shape: an outline, or a function that picks one."""
    def draw(tile, at, angle, tone, rng):
        outline = shape(rng) if shape.__code__.co_argcount == 1 else shape
        leaf(
            tile, at, angle, length * rng.uniform(.6, 1.12), outline, shade(rng, tints) * tone, rng, roll=rng.normal(0, lean),
            pitch=rng.normal(0, .45), **look,
        )
    return draw


def elm_bough():
    outline = ovate(.29, .42, tip=.9)
    return match(bough(21, 1.5, leaves(outline, ELM, .068, spacing=.2, stalk=.10), .024, shoots=14, twigs=9, narrow=1.25), elm(3))


def mulberry_bough():
    plain, split = ovate(.42, .30, tip=.95, base=.42), lobed([(0, 1.0, .75), (.95, .72, .55)], floor=.40)
    draw = leaves(lambda rng: split if rng.random() < .22 else plain, MULBERRY, .096, spacing=.2, stalk=.26)
    return match(bough(22, 1.7, draw, .058, shoots=12, twigs=6, narrow=1.2), mulberry(5))


def poplar_bough():
    outline = ovate(.40, .27, tip=1.05, base=.55)
    return match(
        bough(23, 1.25, leaves(outline, POPLAR, .066, spacing=.2, stalk=.5), .034, shoots=13, twigs=7, open_angle=1.15, narrow=1.2),
        poplar(4),
    )


def apricot_bough():
    outline = ovate(.43, .42, tip=.62, base=.5)
    return match(bough(24, 1.15, leaves(outline, APRICOT, .066, spacing=.2, stalk=.35), .042, shoots=12, twigs=6, narrow=1.1), apricot(9))


def plane_bough():
    outline = lobed([(0, 1.0, .62), (.82, .92, .55), (1.62, .66, .5)], floor=.34, power=1.1)
    return match(bough(25, 2.6, leaves(outline, PLANE, .150, stalk=.34, spacing=.25), .115, shoots=10, twigs=5), plane(2))


def willow_bough():
    return match(curtain(26, 1.7, leaves(ovate(.095, .35, tip=1.0, base=.7), WILLOW, .105, spacing=.2, stalk=.06), .017), willow(6))


def sallow_bough():
    outline = ovate(.095, .35, tip=1.0, base=.7)
    return match(
        bough(29, 1.05, leaves(outline, WILLOW, .095, spacing=.2, stalk=.06), .021, shoots=13, twigs=6, open_angle=.6, narrow=1.2),
        willow(6),
    )


def juniper_bough():
    """Cords of scale leaves seen from further off: short dense brushes."""
    tints = [(.185, .255, .150), (.230, .300, .175), (.150, .215, .130), (.275, .330, .200)]

    def draw(tile, at, angle, tone, rng):
        line = curve(at, angle, rng.uniform(.030, .070), rng.uniform(-.5, .5), 4)
        stem(tile, line, np.linspace(.0040, .0018, len(line)), shade(rng, tints) * 1.25 * tone, shadow=.3)
    return match(bough(27, .95, draw, .015, shoots=17, twigs=5, open_angle=.5, bare=.05, narrow=1.25), juniper(7))


def saxaul_bough():
    tints = [(.360, .390, .215), (.420, .430, .250), (.300, .335, .185), (.470, .440, .270)]

    def draw(tile, at, angle, tone, rng):
        line = curve(at, angle, rng.uniform(.07, .16), rng.uniform(-.7, .7), 5)
        stem(tile, line, np.linspace(.0024, .0014, len(line)), shade(rng, tints) * tone, shadow=.22)
    return match(bough(28, .95, draw, .022, shoots=11, twigs=7, open_angle=.6), saxaul(3))


def quarters(size, draw):
    """Four small pictures in one tile. draw(tile, number, middle x, lower y)."""
    tile = Tile(size)
    for i in range(4):
        draw(tile, i, (i % 2 - .5) * size / 2, (1 - i // 2) * size / 2)
    return tile


def vine(seed):
    """Four single leaves of the grape vine, 13 to 15 cm long, stalks at the bottom."""
    rng = np.random.default_rng(seed)

    def draw(tile, i, x, y):
        five = [(0, 1.0, .60), (.95, .86, .50), (1.95, .60, .5)]
        shape = lobed(five if i != 2 else [(0, 1.0, .8), (1.0, .82, .7)], floor=.50 if i != 2 else .62, teeth=3.1, depth=.09, power=1.15)
        leaf(
            tile, (x, y + .008), rng.normal(0, .05), .098, shape, shade(rng, VINE, .1), rng, spacing=.17, slope=.8, palm=(0, .95, 1.95),
            stalk=.48, stalk_tint=(.52, .33, .20), cup=.2, patchy=.08,
        )
    return quarters(.32, draw)


def fallen(seed):
    """Dry leaves from the ground: elm, mulberry, apricot, poplar."""
    rng = np.random.default_rng(seed)
    dry = [(.52, .39, .20), (.60, .47, .22), (.42, .29, .16), (.62, .52, .30), (.50, .33, .16)]

    def draw(tile, i, x, y):
        shape = [
            ovate(.27, .42, teeth=17, depth=.1), ovate(.42, .30, base=.42, teeth=13, depth=.09), ovate(.43, .42, tip=.62, teeth=15),
            ovate(.40, .27, tip=1.05, teeth=16),
        ][i]
        leaf(
            tile, (x, y + .004), rng.normal(0, .06), .058, shape, shade(rng, dry), rng, spacing=.12, stalk=.35,
            stalk_tint=(.42, .29, .17), cup=.6, patchy=.35,
        )
    return quarters(.18, draw)


def thorn(seed):
    """Camel thorn: stiff green spines, small round leaves, a few pink pea flowers."""
    rng = np.random.default_rng(seed)
    tile, shape = Tile(.34), ovate(.24, .55, tip=.5, base=.6)
    tints = [(.360, .430, .200), (.430, .490, .235), (.300, .370, .165)]
    main = [
        curve((rng.normal(0, .01), 0), (i - 2) * .27 + rng.normal(0, .06), rng.uniform(.24, .32), rng.uniform(-.3, .3)) for i in range(5)
    ]
    for line in main:
        stem(tile, line, np.linspace(.0018, .0008, len(line)), (.44, .47, .24))
        for k in range(15):
            t = .12 + .86 * k / 15
            at, a = along(line, t)
            side = 1 if k % 2 else -1
            spine = curve(at, a + side * rng.uniform(.8, 1.15), rng.uniform(.018, .036), 0, 3)
            stem(tile, spine, np.linspace(.0010, .0003, len(spine)), (.56, .56, .30))
            leaf(
                tile, at, a + side * rng.uniform(.3, 1.4), rng.uniform(.012, .022), shape, shade(rng, tints), rng, roll=rng.normal(0, .5),
                stalk=.12, spacing=.3,
            )
            if rng.random() < .14:
                stem(tile, [spine[-2], spine[-2] + (0, .005)], [.0030, .0018], (.70, .30, .40))
    return tile


def wormwood(seed):
    """Silver-grey feathery leaves on upright stalks."""
    rng = np.random.default_rng(seed)
    tile = Tile(.36)
    tints = [(.455, .490, .385), (.520, .545, .440), (.390, .425, .325)]
    for i in range(7):
        line = curve((rng.normal(0, .012), 0), (i - 3) * .17 + rng.normal(0, .05), rng.uniform(.24, .35), rng.uniform(-.25, .25), 10)
        stem(tile, line, np.linspace(.0020, .0009, len(line)), (.50, .44, .33))
        for k in range(20):
            at, a = along(line, .06 + .92 * k / 20)
            frond = curve(
                at, a + (1 if k % 2 else -1) * rng.uniform(.5, 1.1), rng.uniform(.026, .050) * (1.1 - k / 30), rng.uniform(-.6, .6), 5,
            )
            tint = shade(rng, tints)
            stem(tile, frond, .0008, tint, shadow=.03)
            for q in range(6):
                b, c = along(frond, .3 + .7 * q / 6)
                tooth = curve(b, c + (1 if q % 2 else -1) * .7, rng.uniform(.006, .013), 0, 2)
                stem(tile, tooth, [.0010, .0010, .0006], tint * 1.12, shadow=.03)
    return tile


def herbs(seed):
    """Weeds that live beside ditches: plantain, dandelion, mallow, mint."""
    rng = np.random.default_rng(seed)
    greens = [(.270, .390, .120), (.340, .450, .150), (.220, .330, .100)]

    def dandelion(u, v):
        t = np.clip(u, 0, 1)
        w = .16 * np.sin(t ** 1.6 * np.pi) ** .6 * (.45 + .55 * np.abs(((t * 5.5 + np.abs(v)) % 1) * 2 - 1)) + .012
        return np.where((u > 0) & (u < 1), w - np.abs(v), -.05)

    def draw(tile, i, x, y):
        if i == 3:
            line = curve((x, y + .004), 0, .125, .2)
            stem(tile, line, np.linspace(.0016, .0009, len(line)), (.42, .36, .24))
            for k in range(12):
                at, a = along(line, .15 + .82 * k / 12)
                leaf(
                    tile, at, a + (1 if k % 2 else -1) * rng.uniform(.8, 1.2), .042 - k * .0018, ovate(.27, .4, teeth=9, depth=.10),
                    shade(rng, greens), rng, roll=rng.normal(0, .4), stalk=.08, spacing=.16,
                )
            return
        shape = [ovate(.24, .5, tip=.8), dandelion, lobed([(0, 1, .7), (.95, .97, .6), (1.9, .85, .6)], floor=.78, teeth=3.5, depth=.05)][i]
        long, stalk = [(.105, .25), (.140, .02), (.066, .95)][i]
        leaf(
            tile, (x, y + .004), rng.normal(0, .04), long, shape, shade(rng, greens), rng, spacing=.14, stalk=stalk,
            palm=(0, .95, 1.9) if i == 2 else (), cup=.3,
        )
    return quarters(.32, draw)


def blades(seed):
    """Eight upright strips: two green blades, a dry one, foxtail, wild barley, reed leaf, reed cane, straw."""
    rng = np.random.default_rng(seed)
    tile = Tile(.32)
    y = np.linspace(0, .316, 14)

    def strip(i, tint, half, tip=None, lines=5):
        x = (i - 3.5) * .04
        got = tile.patch((x - .019, 0), (x + .019, .32))
        where, px, py = got
        v = (px - x) / half
        c = np.asarray(tint)[None, None] * (1 + .10 * np.sin(v * 3.14 * lines) + .10 * np.sin(py * 60 + i))[..., None]
        c = c * (1 - .22 * np.exp(-(v / .10) ** 2))[..., None]
        if tip is not None:
            k = np.clip((py / .32 - .55) / .45, 0, 1)[..., None]
            c = c * (1 - k) + np.asarray(tip) * k
        tile.lay(where, half - np.abs(px - x), c, v * .55, np.zeros_like(v), shadow=0)
    strip(0, (.315, .425, .140), .017, (.470, .490, .200))
    strip(1, (.255, .365, .115), .017, (.330, .430, .150))
    strip(2, (.640, .545, .330), .017, (.700, .610, .400))
    strip(5, (.375, .450, .190), .017, (.560, .540, .270), lines=9)
    strip(6, (.620, .580, .340), .017, (.540, .520, .260), lines=7)
    strip(7, (.740, .640, .380), .017, None, lines=6)
    for k in np.arange(.02, .32, .075):                      # the joints of the cane and of the straw
        for i in (6, 7):
            x = (i - 3.5) * .04
            stem(tile, [(x - .016, k), (x + .016, k + .001)], .0016, (.42, .33, .18), shadow=.1)
    for i, tint, spread, long, count in ((3, (.560, .520, .300), .95, .013, 260), (4, (.600, .560, .330), .42, .050, 70)):
        x = (i - 3.5) * .04
        stem(tile, np.stack([np.full(14, x), y], 1), .0013, (.44, .48, .22))
        for k in range(count):
            t = k / count
            wide = np.sin(np.clip(t * 1.05, 0, 1) * np.pi) ** .5
            side = 1 if k % 2 else -1
            at = (x + side * wide * .0035 * rng.random(), .03 + t * .25)
            hair = curve(at, side * spread * rng.uniform(.6, 1.1), long * rng.uniform(.6, 1.1), -side * .3, 3)
            stem(tile, hair, [.0010, .0006, .0004, .0003], shade(rng, [tint, (.5, .53, .27)]), shadow=.1)
            if i == 4:
                grain = curve(at, side * .3, .013, 0, 2)
                stem(tile, grain, [.0012, .0018, .0006], shade(rng, [(.47, .50, .25), tint]), shadow=.3)
    return tile


def plume(seed):
    """The seed head of the common reed, brown-violet, nodding to one side."""
    rng = np.random.default_rng(seed)
    tile = Tile(.36)
    line = curve((-.03, 0), .02, .35, .5, 14)
    tints = [(.430, .330, .270), (.520, .420, .330), (.360, .265, .230), (.590, .500, .400)]
    stem(tile, line, np.linspace(.0018, .0008, len(line)), (.55, .48, .30))
    for k in range(64):
        t = k / 64
        at, a = along(line, .08 + .9 * t)
        side = 1 if k % 2 else -1
        long = .115 * np.sin(np.clip(t * .9 + .12, 0, 1) * np.pi) ** .7 * rng.uniform(.6, 1.1)
        branch = curve(at, a + side * rng.uniform(.15, .55), long, .55 + side * .2, 6)
        stem(tile, branch, .0006, (.52, .44, .32), shadow=.1)
        for q in range(16):
            b, c = along(branch, .15 + .85 * q / 16)
            tuft = curve(b, c + rng.normal(0, .5), rng.uniform(.006, .012), 0, 2)
            stem(tile, tuft, [.0009, .0012, .0003], shade(rng, tints), shadow=.12)
    return tile


def reed(seed):
    """A stand of common reed, 2.4 m high, for all but the nearest stalks."""
    rng = np.random.default_rng(seed)
    tile, shape, jobs = Tile(2.4), ovate(.036, .30, tip=1.1, base=.6), []
    for i in range(9):
        x, high = (i - 4) * .11 + rng.normal(0, .03), rng.uniform(1.5, 2.2)
        line = curve((x, 0), x * .12 + rng.normal(0, .05), high, rng.normal(0, .14), 14)
        order, old = rng.random(), rng.random() < .25
        jobs.append((order, line, None, old))
        jobs += [(order + rng.random() * .4 - .1, line, (.16 + .84 * k / 13, 1 if k % 2 else -1), old) for k in range(14)]
    for _, line, at, old in sorted(jobs, key=lambda j: j[0]):
        tint = shade(rng, STRAW if old else REED)
        if at is None:
            stem(tile, line, np.linspace(.0075, .003, len(line)), tint * 1.1, joints=.22)
            continue
        root, a = along(line, at[0])
        leaf(
            tile, root, a + at[1] * rng.uniform(.3, .95), rng.uniform(.32, .58), shape, tint, rng, roll=rng.normal(0, .5),
            pitch=rng.normal(0, .3), spacing=.5, stalk=0, cup=.4,
        )
    return tile


def feathers(seed):
    """Four feathers without colour, which comes from the bird: flight feather, tail feather, covert, down."""
    rng = np.random.default_rng(seed)

    def draw(tile, i, x, y):
        long, half, off = [(.148, .0155, .30), (.148, .0200, .0), (.120, .034, .0), (.105, .030, .0)][i]
        got = tile.patch((x - .039, y), (x + .039, y + .158))
        where, px, py = got
        t = np.clip((py - y - .004) / long, 0, 1)
        w = half * np.clip(t * 9, 0, 1) ** .5 * np.clip((1 - t) * [7, 9, 3.0, 2.6][i], 0, 1) ** .5
        q = px - x
        w = w * np.where(q > 0, 1 + off, 1 - off)
        barb = (np.abs(q) * [1.3, 1.1, .8, .5][i] - (py - y)) / .0011
        gap = np.zeros_like(q)
        for _ in range(4 if i < 2 else 9):
            at, side = rng.uniform(.2, .9) * long, rng.choice([-1, 1])
            gap = np.maximum(
                gap, np.exp(-(((np.abs(q) * 1.2 - (py - y)) + at) / .0009) ** 2) * (np.sign(q) == side) * (np.abs(q) > half * .5),
            )
        inside = np.where((py > y + .004) & (t < 1), w - np.abs(q), -.01) - gap * .02
        if i == 3:
            inside = inside - .010 * np.abs(np.sin(barb * .9)) * np.clip(np.abs(q) / half, 0, 1)
        ridge = np.sin(barb * 6.283)
        c = np.full(q.shape + (3,), .72) * (1 + .07 * ridge + .05 * np.sin(barb * .37))[..., None]
        shaft = np.exp(-(q / .0009) ** 2)[..., None]
        c = c * (1 - .14 * np.clip(1 - inside / .004, 0, 1))[..., None] * (1 - shaft) + .86 * shaft
        tile.lay(where, inside, c, np.clip(q / half, -1, 1) * .45 + ridge * .12, ridge * .12, shadow=0)
        stem(tile, [(x, y), (x, y + .012)], [.0011, .0009], (.85, .82, .74), shadow=0)
    return quarters(.32, draw)


def fruit(seed):
    """Skins: dark grape, green grape, apricot, mulberry."""
    rng = np.random.default_rng(seed)
    tile = Tile(.32)

    def draw(tile, i, x, y):
        where, px, py = tile.patch((x - .08, y), (x + .08, y + .16))
        spots = sum(np.sin(px * a + py * b + c) for a, b, c in rng.uniform(-260, 260, (7, 3))) / 7
        low, high = [((.115, .060, .130), (.300, .215, .330)), ((.420, .490, .200), (.640, .660, .370)),
                     ((.800, .420, .130), (.930, .620, .260)), ((.100, .040, .075), (.260, .080, .120))][i]
        k = np.clip(.5 + spots, 0, 1)[..., None]
        tile.color[where] = np.array(low) * (1 - k) + np.array(high) * k
        tile.normal[where] = 0
        tile.cover[where] = 1
    for i in range(4):
        draw(tile, i, (i % 2 - .5) * .16, (1 - i // 2) * .16)
    return tile


TILES = {
    'elm-a': lambda: elm(3), 'elm-b': lambda: elm(8), 'mulberry-a': lambda: mulberry(5), 'mulberry-b': lambda: mulberry(11),
    'poplar': lambda: poplar(4), 'willow': lambda: willow(6), 'apricot': lambda: apricot(9), 'plane': lambda: plane(2),
    'juniper': lambda: juniper(7), 'saxaul': lambda: saxaul(3), 'vine': lambda: vine(5), 'fallen': lambda: fallen(4),
    'thorn': lambda: thorn(8), 'wormwood': lambda: wormwood(2), 'herbs': lambda: herbs(6), 'blades': lambda: blades(1),
    'plume': lambda: plume(3), 'feathers': lambda: feathers(2), 'fruit': lambda: fruit(5),
    'reed': lambda: reed(12),
    'elm-bough': elm_bough, 'mulberry-bough': mulberry_bough, 'poplar-bough': poplar_bough, 'willow-bough': willow_bough,
    'apricot-bough': apricot_bough, 'plane-bough': plane_bough, 'juniper-bough': juniper_bough, 'saxaul-bough': saxaul_bough,
    'sallow-bough': sallow_bough,
}

if __name__ == '__main__':
    out, *names = sys.argv[sys.argv.index('--') + 1:]
    os.makedirs(out, exist_ok=True)
    for number, (name, make) in enumerate(TILES.items()):
        if not names or name in names:
            color, surface = make().finish()
            write_png(f'{out}/plants-a-{number:02d}-color.png', color)
            write_png(f'{out}/plants-a-{number:02d}-surface.png', surface)
            print(name, f'{surface[..., 2].mean():.2f} covered', flush=True)

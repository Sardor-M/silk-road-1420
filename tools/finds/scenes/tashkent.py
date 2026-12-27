"""The finds of Tashkent, on the morning the caravan leaves. See samarkand.py for how scenes are put together."""
from common import *  # noqa: F403


def grapes():
    """The big one stands on the small one. The wall is behind them, 2.3 m high."""
    s, big, hand = Part(), Part('big', (0, .40, -.16)), Part('big-bunch', (0, 0, 0))
    m = frame((0, .02, -.12), yaw=math.pi / 2, scale=.80)
    crawl = dict(hip=(0, .43, -.20), chest=(0, .44, .16), head=(.03, .47, .44), knees=[(.11, .09, -.14), (-.11, .09, -.14)], feet=[(.11, .05, -.46), (-.11, .05, -.46)], toes=[(0, -.2, -1), (0, -.2, -1)], grip=(.1, .1))
    person(s, m, crawl, [(.17, .05, .24), (-.17, .05, .24)], [(.20, .25, .20), (-.20, .25, .20)], coat='#5d7a4d', trim='#d9c07a', sash='#8c3a2a', trousers='#d6c8a8', boots='#a97250', hat='cap', hat_color='#7c2a24', skin=1, look=(1.05, -.05), tris=(2200, 2100), seed=3)
    k = frame((0, .455, -.15), yaw=math.pi + .12, scale=.80)
    reach = dict(STAND, chest=(0, 1.27, .03), head=(0, 1.55, .04), feet=[(.12, .07, .02), (-.12, .07, .02)], grip=(.3, .75))
    person(big, k, reach, [(.13, 1.83, .13), (-.17, 1.97, .14)], [(.24, 1.56, .10), (-.23, 1.68, .08)], coat='#a34a2e', trim='#ecd9a2', sash='#2f5d6b', trousers='#d9cdb4', boots='#b98560', hat='cap', hat_color='#23304f', skin=0, look=(-.25, .55), skirt=.24, tris=(2300, 1900), seed=7)
    c = at(k, -.17, 1.93, .17)
    hand.pivot = tuple(c)
    rng = np.random.default_rng(5)
    def bunch(part, top, n=34):
        for i in range(n):
            t = i / n
            a, r = i * 2.4, .062 * (1 - t) ** .7 + .006
            spin(part, [(.0001, -.021), (.0190, -.003), (.0165, .011), (.0001, .021)], tuple(srgb('#64284c') * rng.uniform(.75, 1.4)), .35, tuple(top + V(math.cos(a) * r, -.03 - t * .19, math.sin(a) * r)), 5)
        part.tube([top + V(0, .05, 0), top, top + V(0, -.07, 0)], .0035, '#7a6a35', segs=4)
    bunch(hand, c)
    for x in (-.50, .33):
        bunch(s, V(x, 2.14, -.50), 30)
    # what the vine still holds, over the edge of the wall
    for i in range(26):
        x, y, z = rng.uniform(-.70, .40), 2.30 + rng.uniform(-.40, .10), -.60 + rng.uniform(.0, .10)
        leaf = frame((x, y, z), yaw=rng.uniform(-.7, .7), pitch=rng.uniform(-.5, .4), roll=rng.uniform(-1, 1), scale=rng.uniform(.8, 1.3))
        s.sheet(lambda u, v: (lambda a, r: (math.sin(a) * r, math.cos(a) * r, .02 * math.cos(3 * a) * v))(u * 6.283, v * .080 * (1 + .16 * math.cos(5 * u * 6.283) - .35 * max(0, -math.cos(u * 6.283)) ** 8)), 20, 1, tuple(srgb('#5f7f33') * rng.uniform(.75, 1.25)), .8, None, leaf)
    s.tube([(-.62, 2.36, -.66), (-.2, 2.33, -.58), (.12, 2.37, -.60), (.44, 2.34, -.66)], [.014, .012, .011, .008], '#6a5138')
    m = frame((.62, 0, .22), yaw=.4)      # an empty basket, full of hope
    spin(s, [(.13, 0), (.165, .10), (.175, .19), (.175, .19), (.180, .195), (.172, .20), (.165, .19), (.165, .19), (.125, .012), (.0001, .010)], lambda p: srgb('#b08a4e') * (1 - .3 * (np.sin(p[:, 1] * 240) * np.sin(np.arctan2(p[:, 0] - .62, p[:, 2] - .22) * 22) > 0))[:, None], .9, m, 24)
    return [s, big, hand]


def listen():
    s, man, melon = Part(), Part('man', (0, 0, 0)), Part('man-melon', (0, 0, 0))
    pose = dict(STAND, chest=(0, 1.265, .02), head=(.02, 1.54, .05), grip=(.45, .65))
    person(man, frame(), pose, [(.30, 1.48, .10), (.10, 1.40, .30)], [(.37, 1.22, .06), (-.24, 1.14, .20)], coat='#2f6a78', trim='#d8c07a', sash='#c98f3d', hat='turban', beard=GREY, skin=2, look=(-.18, -.05), tris=(2900, 2500), seed=2)
    c = V(.185, 1.555, .075)
    melon.pivot = tuple(c)
    k = Sculpt(cell=.0115, tris=1000).under(frame(c, yaw=.25, pitch=.45)).dress('melon', round_about('z', (-1, 0, 0), .29), .7).ball((0, 0, 0), (.092, .090, .145), relief=lambda p: .0022 * np.cos(np.arctan2(p[:, 1], p[:, 0]) * 10))
    k.paint('#7c6a3a').limb((0, 0, .138), (.01, .03, .172), .010, .007, blend=.01)
    melon.clay(k)
    for i, (x, z, yaw) in enumerate([(.62, .22, 1.2), (.92, .10, .6), (.80, .48, 2.0), (-.60, .30, -.6), (-.88, .12, .9), (-.72, .58, 2.6)]):      # the six that were no good
        k = Sculpt(cell=.0145, tris=640).under(frame((x, .125, z), yaw=yaw) @ frame(roll=i * .3)).dress('melon', round_about('z', (0, -1, 0), .40), .7).ball((0, 0, 0), (.138, .127, .20), relief=lambda p: .0025 * np.cos(np.arctan2(p[:, 1], p[:, 0]) * 10))
        k.paint('#7c6a3a').limb((0, 0, .190), (.01, .03, .230), .012, .008, blend=.01)
        s.clay(k)
    return [s, man, melon]


def hen():
    s, h, hh = Part(), Part('hen', (0, 0, 0)), Part('hen-head', (0, 0, 0))
    b = Sculpt(cell=.017, tris=1700, blend=.05).dress('sacking', round_about('y', (0, 0, -1), .44, .21))
    b.ball((0, .20, -.06), (.36, .215, .29), relief=lambda p: .010 * wobble(p, .10))
    b.ball((.30, .36, -.12), (.055, .045, .050)).ball((-.27, .37, -.16), (.06, .04, .05))
    s.clay(b)
    m = frame((0, 0, -.06), yaw=.10, scale=.80)
    hug = dict(SIT, chest=(0, .79, -.02), head=(0, 1.055, .02), knees=[(.11, .53, .30), (-.11, .53, .30)], feet=[(.10, .20, .42), (-.12, .16, .40)], grip=(.75, .75))
    person(s, m, hug, [(.10, .63, .39), (-.10, .62, .39)], [(.25, .68, .14), (-.25, .68, .14)], coat='#c25a3c', trim='#f0d58a', under='#efe3c8', sash='#3d6a74', trousers='#5e3a6a', boots='#8a4a2c', hat='cap', hat_color='#2a5d50', skin=0, look=(.10, .02), tris=(2300, 2400), seed=5, slim=.80)
    hair = Sculpt(cell=.008, tris=900, blend=.004).under(m @ frame((0, 1.055, .02), yaw=.10)).paint(HAIR, .7)
    for x in (1, -1):      # plaits
        hair.path([(x * .070, .02, -.02), (x * .094, -.08, .015), (x * .100, -.18, .060), (x * .094, -.27, .075)], [.020, .019, .016, .010], relief=lambda p: .004 * np.sin(p[:, 1] * 260))
        hair.paint('#c22f2a').ball((x * .094, -.262, .075), (.016, .010, .016), blend=.002).paint(HAIR, .7)
    s.clay(hair)
    k = m @ frame((0, .60, .27), yaw=.75, scale=1.30)
    h.pivot, hh.pivot = tuple(at(k, 0, 0, 0)), tuple(at(k, 0, .185, .085))
    zoo.hen(h, k, hh)
    w = Sculpt(cell=.010, tris=1100, blend=.012).under(k).dress('ikatBlue', lambda p: (.5 + p[:, 2] / .5, .5 + p[:, 1] / .5))
    w.ball((0, .080, -.012), (.112, .085, .140), relief=lambda p: .005 * wobble(p, .05))        # the shawl round the hen
    h.clay(w)
    s.tube([(.30, .36, -.10), (.36, .50, -.10), (.41, .62, -.09)], [.007, .006, .008], '#9a6b3a', .8, 6)       # the spoon
    s.clay(Sculpt(cell=.007, tris=380).under(frame((.425, .665, -.088), roll=.35)).paint('#a8763f', .8).ball((0, 0, 0), (.032, .046, .014)).cut_ball((0, 0, .016), (.024, .036, .014), .003))
    return [s, h, hh]


def haystack():
    s, d, h, e1, e2 = Part(), Part('load', (0, 0, 0)), Part('load-head', (0, 0, 0)), Part('load-head-left', (0, 0, 0)), Part('load-head-right', (0, 0, 0))
    m = frame(scale=.94)
    zoo.donkey(d, m, h, (e1, e2))
    h.pivot, e1.pivot, e2.pivot = tuple(at(m, 0, 1.06, .50)), tuple(at(m, .05, 1.25, .625)), tuple(at(m, -.05, 1.25, .625))
    c = V(0, 1.12, -.10)
    b = Sculpt(cell=.026, tris=2200, blend=.12, soft=.01).paint(lambda p: srgb('#bd984e') * (1 + .16 * wobble(p, .07))[:, None], .97)
    b.ball(tuple(c), (.66, .54, .74), relief=lambda p: .030 * wobble(p, .20)).ball((.05, 1.44, -.28), (.40, .32, .44), relief=lambda p: .03 * wobble(p, .14))
    b.cut_ball((0, .28, 0), (.70, .28, .95), .06).cut_ball((0, .95, .86), (.15, .19, .32), .05)
    d.clay(b)
    rng = np.random.default_rng(31)
    stalks = []
    for _ in range(1700):
        n = rng.normal(size=3)
        n /= np.linalg.norm(n)
        if n[1] < -.5:
            continue
        p, out = surface(b, c, n)
        q = rng.normal(size=3) * V(1, .8, 1) + V(0, -.5, 0)
        q = q - out * (q @ out)
        q = q / np.linalg.norm(q) + out * rng.uniform(.0, .34)
        l = rng.uniform(.09, .24)
        stalks.append((p + out * .002, p + out * .010 + q * l, np.cross(q, out) / max(1e-6, np.linalg.norm(np.cross(q, out))) * .0050, rng.uniform(.50, 1.25)))
    blades(d, stalks, '#d9b766')
    for x in (.20, -.26):      # two ropes hold it, more or less
        d.tube([(lambda p, n: p + n * .004)(*surface(b, (x, 1.05, -.15), (0, math.cos(t), math.sin(t)))) for t in np.linspace(-2.0, 1.25, 30)], .012, '#6d4c28', .95, 5)
    straw(s, (.1, 0, -.9), .75, 60, 9, .02)
    return [s, d, h, e1, e2]


SCENES = dict(grapes=grapes, listen=listen, hen=hen, haystack=haystack)

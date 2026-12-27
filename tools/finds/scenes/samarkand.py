"""The finds of Samarkand. Each function returns the Parts of one scene, standing on y = 0 and facing the visitor (+Z).

A part called 'static' never moves. Others turn or slide about their pivot; 'head' under 'bird' is called 'bird-head'.
"""
from common import *  # noqa: F403


# ------------------------------------------------------------------ the street

def cat():
    s, c = Part(), Part('cat', (0, .60, 0))
    rng = np.random.default_rng(3)
    tones = [('carpetBlue', 1.0), ('carpetRed', .92), ('carpetBlue', .85), ('carpetRed', 1.0), ('carpetBlue', .95)]
    y = .10
    for i, x in enumerate((-.35, 0, .35)):     # rolls underneath keep the pile off the ground
        s.turned([(0.0001, -.40), (.095, -.40), (.095, -.40), (.095, .40), (.095, .40), (.0001, .40)], tuple(srgb('#7c2a22') * (1 - .15 * i)), .95, 18, frame((x, .095, 0), pitch=math.pi / 2), picture='carpetRed', repeat=1, wrap=[2])
    y = .19
    for i, (pic, k) in enumerate(tones):        # folded carpets
        h = .072
        s.box((rng.uniform(-.03, .03), y + h / 2, rng.uniform(-.03, .03)), (1.22 - i * .02, h, .84 - i * .015), (k, k, k), .96, .024, frame((0, 0, 0), yaw=rng.uniform(-.05, .05)), {'+y': pic, '+z': 'linen'})
        y += h
    top = y + .012

    def best(u, v):     # the best one lies on top and hangs over the front
        a, b = (u - .5) * 1.12, v * 1.55
        if b < .80:
            return (a, top + .004 * math.sin(a * 9 + b * 4), -.38 + b)
        t = b - .80
        r = .035
        if t < r * 1.57:
            q = t / r
            return (a, top - r + r * math.cos(q), .42 + r * math.sin(q))
        d = t - r * 1.57
        return (a, top - r - d, .42 + r + .012 * math.sin(a * 11) * min(1, d * 4))
    s.sheet(best, 22, 40, picture='carpetRed', rough=.96, thick=.012)
    for i in range(46):
        x = -.555 + i * 1.11 / 45
        a = best((x / 1.12) + .5, 1)
        s.tube([a, (a[0] + rng.uniform(-.004, .004), a[1] - .03, a[2] + .004), (a[0] + rng.uniform(-.008, .008), a[1] - .055, a[2])], .003, '#d9c7a0', segs=3)
    c.pivot = (0, top, 0)
    zoo.sleeping_cat(c, frame((.05, top + .002, .03), yaw=.95, scale=1.45))
    return [s, c]


def raisins():
    s, b, h = Part(), Part('bird', (.17, .905, .12)), Part('bird-head', (.17, .985, .11))
    crate(s, (0, 0, 0), (.95, .52, .62), seed=4)
    crate(s, (0, .54, 0), (.80, .26, .52), seed=5, color=OLD_WOOD)
    rng = np.random.default_rng(6)
    y = .82
    for x, col, n in ((-.20, '#43231d', 105), (.19, '#9a6a24', 95)):   # dark and golden raisins, in two trays
        spin(s, [(.15, 0), (.185, .055), (.185, .055), (.190, .058), (.186, .060), (.180, .060), (.180, .060), (.172, .048)], '#a9824d', .9, (x, y, 0), 26)
        spin(s, [(.176, .047), (.110, .068), (.0001, .082)], tuple(srgb(col) * .55), .9, (x, y, 0), 22)
        for i in range(n):
            a, q = rng.uniform(0, 6.28), .150 * math.sqrt(rng.uniform(0, 1))
            hgt = .050 + .040 * (1 - (q / .150) ** 2) + rng.uniform(-.006, .006)
            m = frame((x + math.cos(a) * q, y + hgt, math.sin(a) * q), rng.uniform(0, 6), rng.uniform(-.5, .5), scale=rng.uniform(.85, 1.15))
            spin(s, [(.0001, -.0085), (.0082, -.002), (.0060, .006), (.0001, .0092)], tuple(srgb(col) * rng.uniform(.7, 1.35)), .55, m @ frame(pitch=1.5), 5)
    m = frame((.17, .888, .11), yaw=2.6, scale=1.35)
    b.pivot, h.pivot = tuple(apply(m, V(0, 0, 0)[None])[0]), tuple(apply(m, V(0, .066, .012)[None])[0])
    zoo.sparrow(b, m, head=h)
    beak = apply(m, V(0, .085, .062)[None])[0]
    spin(h, [(.0001, -.0075), (.0066, -.003), (.0070, .001), (.0036, .006), (.0001, .0078)], '#b57f2c', .5, frame(beak, yaw=1.2, pitch=1.4), 7)
    for dx, dz in ((.02, .27), (-.05, .24), (.11, .28)):
        spin(s, [(.0001, 0), (.0066, .003), (.0036, .009), (.0001, .010)], '#8a5a20', .5, (.17 + dx, .802, dz), 7)
    return [s, b, h]


def bowl():
    s = Part()
    crate(s, (0, 0, -.02), (.72, .60, .56), seed=9)
    crate(s, (.02, .62, -.02), (.52, .34, .42), seed=10, color=OLD_WOOD)
    y = .985
    s.sheet(lambda u, v: ((u - .5) * .58, y + .004 - max(max(0, abs(u - .5) * .58 - .262) * 3.6, max(0, v * .56 - .485) * 3.2), -.25 + min(v * .56, .485 + max(0, v * .56 - .485) * .1)), 24, 24, '#2f5d6b', .92)
    out = [(.055, .0), (.058, .022), (.058, .022), (.098, .045), (.140, .088), (.166, .135), (.172, .150)]
    inn = [(.172, .150), (.168, .151), (.160, .133), (.133, .088), (.092, .052), (.0001, .040)]
    m = frame((0, y + .006, .02), yaw=.35, pitch=-.0, scale=1.0)
    s.turned(out, '#ffffff', .10, 44, m, 'porcelain', 1, [2])
    s.turned(inn, '#eef2f1', .10, 44, m)
    s.turned([(.0001, .112), (.1475, .112)], '#8f5a20', .16, 36, m)

    def skin(a, h):     # a point just outside the bowl wall
        r = np.interp(h, [q[1] for q in out[2:]], [q[0] for q in out[2:]])
        return apply(m, V(math.sin(a) * r, h, math.cos(a) * r)[None])[0]
    crack = [(-.52, .150), (-.44, .128), (-.47, .112), (-.30, .096), (-.12, .104), (.02, .086), (.16, .098), (.36, .118), (.42, .134), (.50, .150)]
    pts = [skin(a - .35, h) for a, h in crack]
    c = apply(m, V(0, .11, 0)[None])[0]
    s.tube([q + (q - c) * .002 for q in pts], .0014, '#4a3a2c', segs=4)
    for i in range(6):    # six bronze staples across it
        k = (i + .7) / 6.4 * (len(pts) - 1)
        j = int(k)
        q = pts[j] + (pts[j + 1] - pts[j]) * (k - j)
        t = pts[j + 1] - pts[j]
        t /= np.linalg.norm(t)
        n = (q - c) * V(1, .4, 1)
        n /= np.linalg.norm(n)
        a = np.cross(n, t)
        s.tube([q - a * .0105 - n * .002, q - a * .009 + n * .0036, q + a * .009 + n * .0036, q + a * .0105 - n * .002], .0028, '#c98f3c', .22, 6)
    return [s]


def helmet():
    s, b, h = Part(), Part('hen', (-.16, .78, -.04)), Part('hen-head', (-.10, .95, .02))
    crate(s, (0, 0, 0), (.98, .74, .60), seed=12, color=OLD_WOOD)
    y = .758
    straw(s, (0, y, 0), .36, 170, 5, .05)
    m = frame((.22, y + .235, .06), roll=.12, pitch=.10) @ frame(pitch=math.pi)
    prof = [(.128, 0), (.131, .006), (.128, .030), (.128, .030), (.124, .034), (.122, .075), (.108, .125), (.078, .170), (.040, .203), (.014, .225), (.0095, .262), (.0001, .272)]
    s.turned(prof, IRON, .24, 40, m)
    s.turned([(.1315, .006), (.1325, .012), (.1315, .029), (.1300, .031)], BRASS, .23, 40, m)
    s.turned([(.0001, .13), (.095, .10), (.117, .05), (.1235, .003), (.128, 0)], '#6b5b49', .8, 32, m)
    for i in range(10):
        a = i * .628
        spin(s, [(.0001, .006), (.005, .004), (.006, 0)], BRASS, .24, m @ frame((math.sin(a) * .132, .018, math.cos(a) * .132), yaw=a, pitch=-math.pi / 2), 8)
    rng = np.random.default_rng(8)
    egg = [(.0001, -.024), (.012, -.0215), (.0195, -.012), (.0212, 0), (.0190, .012), (.0125, .023), (.0055, .0285), (.0001, .0300)]
    top = apply(m, V(0, .020, 0)[None])[0]
    for i, (x, z) in enumerate([(0, 0), (.045, .02), (-.043, .022), (.018, .056), (-.026, -.046), (.030, -.040), (-.012, .058)]):
        spin(s, egg, tuple(srgb('#ecd9bd' if i % 3 else '#d6a981')), .5, frame(top + V(x, .010 + (.018 if i == 0 else 0) - .1 * abs(x), z), rng.uniform(0, 6), rng.uniform(.6, 1.4)), 14)
    spin(s, egg, '#e4c7a2', .5, frame((.02, y + .034, .20), 1, 1.35), 14)
    m = frame((-.20, y + .012, -.02), yaw=.85, scale=1.15)
    b.pivot, h.pivot = tuple(m[:3, 3]), tuple(apply(m, V(0, .185, .085)[None])[0])
    zoo.hen(b, m, h)
    return [s, b, h]


def water():
    s, d, b1, h1 = Part(), Part('drop', (-.05, .78, -.30)), Part('bird', (.62, 0, .10)), Part('bird-head', (.62, .09, .10))
    walk = dict(STAND, hip=(0, .91, .02), chest=(0, 1.22, .13), head=(0, 1.47, .23), knees=[(.095, .52, .20), (-.095, .48, -.02)], feet=[(.10, .06, .30), (-.10, .10, -.26)], grip=(.8, .8))
    m = frame((-.25, 0, 0), yaw=-1.15)
    person(s, m, walk, [(.10, 1.17, .34), (-.16, 1.10, .30)], [(.25, 1.08, .20), (-.27, 1.05, .12)], coat=Cloth('bandsDust'), trim='#4d3a28', sash='#3d5560', hat='felt', hat_color='#d8cbb0', beard=HAIR, skin=1, skirt=.24, seed=2)
    k = Sculpt(cell=.0135, tris=2700, blend=.05).under(m).paint('#5b3a24', .5)      # a whole goatskin, legs tied off
    k.path([(.20, 1.20, -.17), (0, 1.13, -.215), (-.22, 1.00, -.20)], [.125, .165, .135], blend=.06, relief=lambda p: .006 * wobble(p, .07))
    k.limb((-.24, .98, -.21), (-.31, .84, -.23), .070, .026, blend=.05)
    k.limb((.24, 1.24, -.16), (.34, 1.30, -.13), .060, .020, blend=.05).limb((.12, 1.03, -.27), (.13, .93, -.32), .040, .017).limb((-.10, .96, -.27), (-.09, .86, -.32), .040, .017)
    k.paint('#c7b08a').path([(.16, 1.24, -.10), (.13, 1.335, .05), (.115, 1.355, .16), (.07, 1.27, .262), (-.04, 1.16, .285), (-.13, 1.09, .285)], .0125, blend=.004)
    k.ring((-.295, .865, -.226), .034, .008, frame(roll=.5), blend=.004)
    s.clay(k)
    tip = apply(m, V(-.09, .85, -.325)[None])[0]
    spin(d, [(.0001, -.011), (.0065, -.006), (.0078, .0), (.0045, .008), (.0001, .017)], '#dfeef2', .05, tuple(tip), 9)
    d.pivot = tuple(tip)
    drops(s, [(tip[0], tip[2], 1.5), (.42, .14, 2.6), (.72, .26, 1.8), (1.05, .22, 1.3), (1.32, .34, .9)])
    n = frame((.60, .002, .06), yaw=-.5, scale=1.3)
    b1.pivot, h1.pivot = tuple(n[:3, 3]), tuple(apply(n, V(0, .066, .012)[None])[0])
    zoo.sparrow(b1, n, head=h1)
    for x, z, y in ((.86, .34, 2.6), (1.15, .30, -1.9)):
        zoo.sparrow(s, frame((x, .002, z), yaw=y, scale=1.3))
    return [s, d, b1, h1]


def parrot():
    s, b, h = Part(), Part('bird', (0, 1.56, 0)), Part('bird-head', (0, 1.70, .02))
    spin(s, [(.20, 0), (.20, .05), (.20, .05), (.17, .06), (.055, .10), (.030, .14)], OLD_WOOD, .7)
    s.turned([(.026, .10), (.030, .40), (.020, .46), (.032, .50), (.020, .54), (.024, 1.0), (.018, 1.06), (.030, 1.10), (.018, 1.14), (.021, 1.52), (.036, 1.55), (.030, 1.58), (.0001, 1.61)], '#8c4f2a', .45, 18)
    s.tube([(-.24, 1.53, 0), (0, 1.54, 0), (.24, 1.53, 0)], .015, '#8c4f2a', .5, 9)
    for x in (1, -1):
        spin(s, [(.0001, -.022), (.022, -.010), (.022, .010), (.0001, .022)], BRASS, .25, (x * .25, 1.53, 0), 14)
        spin(s, [(.030, 0), (.046, .034), (.046, .034), (.042, .034), (.0001, .012)], BRASS, .24, (x * .19, 1.545, 0), 18)
    arc = [(math.sin(a) * .30, 1.62 + math.cos(a) * .30 + .02, 0) for a in np.linspace(-1.9, 1.9, 22)]
    s.tube(arc, .008, BRASS, .24, 8)
    s.tube([(.02, 1.56, .012), (.06, 1.44, .03), (.10, 1.46, .02), (.14, 1.53, .015)], .0032, BRASS, .3, 5)
    for i in range(9):
        spin(s, [(.0001, 0), (.004, .002), (.0001, .006)], '#d8c08a', .6, (.12 * math.sin(i * 2.4), .064, .10 + .05 * math.cos(i * 1.9)), 6)
    m = frame((0, 1.548, 0), yaw=.5, scale=1.5)
    b.pivot, h.pivot = (0, 1.55, 0), tuple(apply(m, V(0, .118, .014)[None])[0])
    zoo.parrot(b, m, h)
    return [s, b, h]


def scales():
    s = Part()
    top = 1.42
    crate(s, (0, 0, 0), (1.02, .70, .52), seed=15)

    def table(u, v):       # lies flat on the crate and hangs down at the sides and in front
        x, z = (u - .5) * 1.20, v * .76
        side, front = max(0, abs(x) - .535), max(0, z - .555)
        drop = max(side * 3, front * 3.2)
        return (math.copysign(min(abs(x), .535) + side * .12, x), .729 - drop, -.280 + z - front * .88)
    s.sheet(table, 40, 34, picture='bandsMadder', rough=.92)
    spin(s, [(.115, 0), (.115, .018), (.115, .018), (.060, .034), (.017, .060), (.013, .36), (.022, .385), (.012, .41), (.012, top - .73)], BRASS, .24, (0, .727, -.10))
    beam = Part('beam', (0, top, -.10))
    beam.tube([(-.36, top + .010, -.10), (-.18, top + .016, -.10), (0, top + .022, -.10), (.18, top + .016, -.10), (.36, top + .010, -.10)], [.006, .009, .013, .009, .006], BRASS, .24, 9)
    beam.tube([(0, top, -.10), (0, top + .085, -.10)], [.008, .002], BRASS, .24, 7)
    left, right, head = Part('beam-left', (-.355, top + .01, -.10)), Part('beam-right', (.355, top + .01, -.10)), Part('beam-left-head', (-.355, .98, -.06))
    pan = [(.0001, 0), (.070, .003), (.118, .017), (.134, .030), (.138, .030), (.138, .030), (.120, .012), (.070, -.002), (.0001, -.005)]
    y = top - .52
    for p, x in ((left, -.355), (right, .355)):
        spin(p, pan[::-1], BRASS, .22, (x, y, -.10), 34)
        for k in range(3):
            a = k * 2.094 + .5
            p.tube([(x + math.sin(a) * .134, y + .03, -.10 + math.cos(a) * .134), (x, top + .008, -.10)], .0026, '#8a6a34', .35, 4)
    rng = np.random.default_rng(2)
    spin(right, [(.095, .010), (.075, .045), (.040, .078), (.0001, .092)], '#8f1f10', .95, (.355, y, -.10), 20)
    for i in range(150):       # threads of saffron
        a, q = rng.uniform(0, 6.28), .092 * math.sqrt(rng.uniform(0, 1))
        o = V(.355 + math.cos(a) * q, y + .014 + .080 * (1 - q / .098), -.10 + math.sin(a) * q)
        t = rng.uniform(0, 6.28)
        e = V(math.cos(t), rng.uniform(-.1, .8), math.sin(t)) * rng.uniform(.008, .016)
        right.tube([o, o + e], [.0016, .0008], ('#b3260f', '#d4551a', '#8d170c')[i % 3], .8, 3)
    m = frame((-.355, y + .002, -.10), yaw=.5, scale=1.05)
    head.pivot = tuple(apply(m, V(0, .165, .075)[None])[0])
    zoo.pigeon(left, m, head)
    for x, z, c in ((-.10, .10, '#8f1f10'), (.13, .12, '#c98f2e'), (.36, .08, '#6e5630')):     # spice bowls
        spin(s, [(.045, 0), (.078, .042), (.080, .046), (.080, .046), (.075, .044), (.040, .030)], '#6f8f86', .2, (x, .727, z), 24)
        spin(s, [(.074, .040), (.040, .066), (.0001, .078)], c, .96, (x, .727, z), 20)
    return [s, beam, left, right, head]


def bread():
    s, b, k = Part(), Part('boy', (0, 0, 0)), Part('boy-stack', (0, 1.255, .02))
    m = frame((0, 0, 0), yaw=.12, scale=.80)
    pose = dict(STAND, head=(0, 1.545, .035), knees=[(.10, .50, .05), (-.10, .50, .03)], feet=[(.13, .06, .06), (-.11, .06, -.02)], grip=(.35, .75))
    person(b, m, pose, [(.215, 1.70, .06), (-.075, 1.43, .245)], [(.36, 1.47, .06), (-.27, 1.20, .16)], coat='#4f7a86', trim='#c98f3d', under='#e8dcc2', sash='#b5542b', hat='cap', hat_color='#2b3a5c', skin=0, look=(.10, -.02), skirt=.245, seed=5)
    top = .80 * 1.685
    k.pivot = (0, top, .02)
    k.turned([(.205, 0), (.215, .012), (.215, .012), (.0001, .014)], '#a9824d', .9, 30, frame((0, top - .010, .02)))
    rng = np.random.default_rng(12)

    def crust(p):
        r = np.hypot(p[:, 0] - p[:, 0].mean(), p[:, 2] - p[:, 2].mean())
        a, c = srgb('#dba75c'), srgb('#96581f')
        n = np.clip(.35 + .5 * wobble(p, .05, 3) + (r > .095) * .35, 0, 1)[:, None]
        return a + (c - a) * n
    loaf = [(.080, 0), (.128, .008), (.145, .026), (.140, .044), (.112, .054), (.088, .046), (.070, .036), (.040, .034), (.0001, .036)]

    def loaf_at(part, mm):
        part.turned(loaf, crust, .7, 26, mm)
        for q in range(9):
            a = q * 2.4
            r = .010 + .055 * math.sqrt(q / 9)
            part.turned([(.0032, .0355), (.0030, .0375), (.0001, .0378)], '#6b3c15', .8, 5, mm @ frame((math.cos(a) * r, 0, math.sin(a) * r)))
    y = top + .004
    for i in range(11):
        loaf_at(k, frame((rng.uniform(-.016, .016) + .004 * i, y, .02 + rng.uniform(-.014, .014)), rng.uniform(0, 6), rng.uniform(-.03, .03)))
        y += .0455
    # the twelfth, with a bite out of it
    c = Sculpt(cell=.007, tris=900, blend=.004, soft=.003).under(m @ frame((-.050, 1.475, .275), yaw=.3, pitch=1.15, roll=.3)).paint(lambda p: srgb('#d39a4e') + (srgb('#8f521d') - srgb('#d39a4e')) * np.clip(.4 + .5 * wobble(p, .05), 0, 1)[:, None], .75)
    c.ring((0, 0, 0), .098, .026, blend=.02).ball((0, -.002, 0), (.10, .014, .10), blend=.02)
    c.paint('#f0dfb8')
    for x, z in ((.10, .055), (.125, .010), (.075, .100)):
        c.cut_ball((x, 0, z), .042, .003)
    b.clay(c)
    return [b, k]


# ------------------------------------------------------------------ the square

def kittens():
    s, k1, k2 = Part(), Part('one', (.02, .80, .04)), Part('two', (.02, .80, .04))
    glaze = lambda p: srgb('#b0714a') + (srgb('#7e4a2c') - srgb('#b0714a')) * np.clip(.5 + .8 * wobble(p, .16), 0, 1)[:, None]
    for i, (x, z, h, r, mo) in enumerate([(-.66, -.12, .92, .33, .20), (.02, .02, .84, .34, .215), (.70, -.10, .96, .32, .19)]):
        prof = jar_profile(h, r, mo)
        s.turned(prof[:9], glaze, .75, 40, frame((x, 0, z)))
        s.turned(prof[8:], '#4b2d1c', .9, 32, frame((x, 0, z)))
        for q in (.62, .66):
            s.turned([(r * .985, h * q - .008), (r * 1.005, h * q), (r * .985, h * q + .008)], '#8f5836', .8, 36, frame((x, 0, z)))
    rng = np.random.default_rng(1)
    for x, z, y, mo, c, n in ((-.66, -.12, .88, .20, '#cf9d4b', 110), (.70, -.10, .92, .19, '#d9c48c', 110)):
        spin(s, [(mo * .94, y), (mo * .5, y + .045), (.0001, y + .060)], tuple(srgb(c) * .8), .95, (x, 0, z), 24)
        for _ in range(n):
            a, q = rng.uniform(0, 6.28), mo * .9 * math.sqrt(rng.uniform(0, 1))
            o = V(x + math.cos(a) * q, y + .064 - .062 * (q / mo) ** 1.4, z + math.sin(a) * q)
            t = rng.uniform(0, 6.28)
            d = V(math.cos(t), rng.uniform(-.2, .2), math.sin(t)) * .0068
            s.tube([o - d, o, o + d], [.0008, .0038, .0008], tuple(srgb(c) * rng.uniform(.8, 1.2)), segs=4)
    zoo.kitten(k1, frame((-.055, .845, .10), yaw=-.25, scale=1.5), '#4a453f')
    zoo.kitten(k2, frame((.115, .835, .085), yaw=.35, scale=1.4), lambda p: srgb('#c88742') + (srgb('#f1e4cd') - srgb('#c88742')) * (wobble(p, .05, 2) > .1)[:, None])
    # one more tail over the rim
    t = Sculpt(cell=.006, tris=500, blend=.01).paint('#efe5d2').path([(-.12, .80, -.10), (-.19, .885, -.14), (-.245, .85, -.17), (-.262, .74, -.18), (-.245, .66, -.18)], [.024, .023, .021, .019, .011], relief=zoo.fur(.0025, .013))
    s.clay(t)
    return [s, k1, k2]


def melon():
    s, b, h = Part(), Part('hog', (.10, .36, .24)), Part('hog-head', (.10, .41, .28))
    rng = np.random.default_rng(21)
    spots = [(-.34, .135, .02, .3), (.0, .135, -.10, 1.2), (.34, .135, .0, -.4), (-.17, .345, -.06, .8), (.18, .345, -.08, -.3)]
    for i, (x, y, z, yaw) in enumerate(spots):
        k = Sculpt(cell=.0135, tris=1100).under(frame((x, y, z), yaw=yaw)).dress('melon', round_about('z', (0, -1, 0), .43), .7).ball((0, 0, 0), (.150, .138, .215), relief=lambda p: .0025 * np.cos(np.arctan2(p[:, 1], p[:, 0]) * 10))
        k.paint('#7c6a3a').limb((0, 0, .205), (.01, .03, .245), .012, .008, blend=.01)
        s.clay(k)
    # the open one, with a neat round hole eaten into it
    m = frame((.06, .125, .38), yaw=1.35, roll=-.1)
    k = Sculpt(cell=.0105, tris=2300, blend=.004, soft=.0018).under(m)
    k.dress('melon', round_about('z', (0, -1, 0), .41), .7).ball((0, 0, 0), (.145, .125, .205))
    k.paint('#f3dfa4', .35).ball((0, 0, 0), (.133, .113, .193), blend=.0)
    k.cut_ball((-.115, .070, .03), .098, .004).cut_ball((-.075, .105, -.045), .060, .004)
    s.clay(k)
    for _ in range(26):
        a = rng.uniform(0, 6.28)
        o = V(.02 + math.cos(a) * rng.uniform(.05, .26), .006, .56 + math.sin(a) * rng.uniform(.0, .12))
        s.tube([o - V(.006, 0, 0), o, o + V(.006, 0, .003)], [.001, .0042, .001], '#f0e2b4', .5, 4)
    m = frame((.03, .006, .635), yaw=2.95, scale=1.45)
    b.pivot, h.pivot = tuple(m[:3, 3]), tuple(apply(m, V(0, .050, .050)[None])[0])
    zoo.hedgehog(b, m, h)
    return [s, b, h]


def donkey():
    s, man, h, e1, e2 = Part(), Part('man', (-1.98, 0, 0)), Part('head', (.0, 1.0, .0)), Part('head-left', (0, 0, 0)), Part('head-right', (0, 0, 0))
    m = frame((.55, 0, 0), yaw=-math.pi / 2 + .12)
    at = lambda *p: apply(m, V(*p)[None])[0]
    zoo.donkey(s, m, h, (e1, e2))
    h.pivot, e1.pivot, e2.pivot = tuple(at(0, 1.06, .50)), tuple(at(.05, 1.25, .625)), tuple(at(-.05, 1.25, .625))
    # a saddle cloth and one small bundle

    def cloth(u, v):
        a = (u - .5) * 2.35
        r = .232
        x, y = math.sin(a) * r, .78 + math.cos(a) * r
        if abs(a) > .9:
            x, y = math.copysign(r * math.sin(.9) + (abs(a) - .9) * .02, a), .78 + r * math.cos(.9) - (abs(a) - .9) * r
        return tuple(at(x, y + .012, -.25 + v * .46))
    s.sheet(cloth, 26, 12, picture='sacking', rough=.95)
    k = Sculpt(cell=.012, tris=1700, blend=.03).under(m).paint('#cdb98f').ball((0, 1.10, -.02), (.125, .105, .155), relief=lambda p: .008 * wobble(p, .05) - .004 * np.sin(p[:, 2] * 90))
    k.ball((0, 1.20, -.02), (.045, .045, .04), blend=.03)
    k.paint('#7c5a34').ring((0, 1.175, -.02), .036, .010, blend=.004).ring((0, 1.09, -.02), .126, .009, frame(pitch=math.pi / 2), blend=.004)
    s.clay(k)
    for a, b in (((.060, 1.055, .80), (-.060, 1.055, .80)),):      # halter
        h.tube([at(math.sin(t) * .080, 1.075 + math.cos(t) * .082, .800 - math.cos(t) * .036) for t in np.linspace(0, 6.283, 17)], .0095, '#a3382a', .9, 6)
    h.tube([at(.080, 1.09, .79), at(.098, 1.19, .67), at(.050, 1.275, .60), at(-.050, 1.275, .60), at(-.098, 1.19, .67), at(-.080, 1.09, .79)], .009, '#a3382a', .9, 6)
    lean = dict(hip=(0, .84, -.06), chest=(0, 1.12, -.25), head=(0, 1.38, -.27), knees=[(.10, .48, .14), (-.10, .46, .02)], feet=[(.12, .07, .34), (-.11, .06, .12)], grip=(.95, .95))
    mm = frame((-1.95, 0, -.02), yaw=math.pi / 2)
    person(man, mm, lean, [(.05, 1.09, .27), (-.04, 1.05, .15)], [(.20, 1.02, .06), (-.24, .98, -.05)], coat='#a8743a', trim='#5a3a1f', sash='#2f4d57', hat='turban', hat_color='#d9d0bd', beard=GREY, skin=1, look=(0, .05), skirt=.24, seed=4)
    a, b = apply(mm, V(.05, 1.09, .29)[None])[0], at(0, .995, .80)
    c = apply(mm, V(-.04, 1.05, .15)[None])[0]
    s.tube([c + V(-.10, -.32, .02), c + V(-.05, -.14, .02), c, a, *[a + (b - a) * t + V(0, -.05 * math.sin(t * math.pi), 0) for t in np.linspace(.12, 1, 9)]], .011, '#c9b182', .95, 7)
    return [s, man, h, e1, e2]


def goat():
    s, h, pg = Part(), Part('head', (0, .82, .0)), Part('head-page', (0, .8, .6))
    m = frame((-.42, 0, -.10), yaw=.95)
    at = lambda *p: apply(m, V(*p)[None])[0]
    zoo.goat(s, m, h)
    h.pivot = tuple(at(0, .80, .36))
    mouth = at(0, .822, .645)
    pg.pivot = tuple(mouth)
    d = at(0, 0, 1) - at(0, 0, 0)
    side = at(1, 0, 0) - at(0, 0, 0)

    def page(u, v):     # half a page still sticking out
        a, b = (u - .5) * .15, v * .19
        return tuple(mouth + side * a + d * (b * .72 - .01) + V(0, -b * .55 - .8 * b * b + .012 * math.sin(a * 40 + v * 3), 0))
    pg.sheet(page, 10, 12, picture='poem', rough=.9)
    c = (.44, 0, .36)
    crate(s, c, (.66, .44, .46), frame((0, 0, 0), yaw=0), seed=31)
    y = .458
    cols = ['#6b2a22', '#2c4a63', '#3f5a3c', '#7a5326']
    for i, (x, z, yaw) in enumerate([(-.14, -.03, .2), (-.12, -.02, -.12), (-.15, -.02, .35)]):   # closed books
        M = frame((c[0] + x, y + i * .042, c[2] + z), yaw=yaw)
        s.box((0, .019, 0), (.19, .038, .25), '#e8d9b4', .9, .003, M)
        s.box((0, .002, 0), (.20, .005, .262), cols[i], .6, .002, M).box((0, .0385, 0), (.20, .005, .262), cols[i], .6, .002, M).box((-.098, .020, 0), (.006, .040, .262), cols[i], .6, .002, M)
    o = V(c[0] + .15, y + .006, c[2] + .03)
    s.sheet(lambda u, v: tuple(o + V((u - .5) * .30 * .98, .028 * math.sin(abs(u - .5) * 2 * math.pi) * (1 - abs(u - .5)), (v - .5) * .24)), 16, 4, '#6b2a22', .7)
    for sgn, pic in ((-1, 'poem'), (1, 'ledger')):
        s.sheet(lambda u, v, sgn=sgn: tuple(o + V(((u - 1) if sgn < 0 else u) * .142, .010 + .030 * math.sin((1 - u if sgn < 0 else u) * math.pi) ** .8, (v - .5) * .225)), 10, 4, picture=pic, rough=.9)
    for x, z, yaw in ((.10, .86, .5), (.52, .80, -.4), (-.12, .74, 1.4)):    # torn accounts on the ground
        M = frame((x, .008, z), yaw=yaw)
        s.sheet(lambda u, v: ((u - .5) * .15, .012 * math.sin(u * 5 + v * 4) + .012, (v - .5) * (.20 - .05 * math.sin(u * 14) ** 2)), 10, 6, picture='ledger', rough=.9, m=M)
    return [s, h, pg]


CHESSMEN = {
    'pawn': [(.0085, 0), (.0090, .004), (.0060, .010), (.0055, .016), (.0001, .021)],
    'rook': [(.0110, 0), (.0115, .006), (.0085, .014), (.0085, .030), (.0110, .034), (.0110, .034), (.0050, .030), (.0001, .029)],
    'king': [(.0125, 0), (.0130, .006), (.0085, .018), (.0095, .032), (.0060, .040), (.0050, .046), (.0001, .051)],
    'giraffe': [(.0110, 0), (.0110, .005), (.0055, .014), (.0040, .044), (.0060, .050), (.0045, .057), (.0001, .060)],
    'camel': [(.0110, 0), (.0110, .005), (.0070, .012), (.0100, .020), (.0060, .027), (.0085, .034), (.0001, .040)],
}


def chess():
    s, a = Part(), Part('loser', (-.72, .1, 0))
    s.sheet(lambda u, v: ((u - .5) * 2.35, .010 + .003 * math.sin(u * 17 + v * 9), (v - .5) * 1.45), 20, 12, picture='carpetBlue', rough=.96, thick=.012)
    y = .25
    s.box((0, y, 0), (.67, .035, .515), '#6b4323', .5, .006, None, {'+y': 'chess'})
    for x in (1, -1):
        for z in (1, -1):
            s.box((x * .28, y / 2, z * .21), (.05, y, .05), '#6b4323', .6, .008)
    cell = .67 / 13.4 * (336 / 336)
    cz = .515 / 258 * (336 / 13.4)
    cx = .67 / 336 * (336 / 13.4)
    top = y + .0178
    sq = lambda f, r: ((f - 5) * cx, top, (r - 4.5) * cz)

    def man(kind, f, r, c, k=1.15):
        spin(s, CHESSMEN[kind], c, .35, frame(sq(f, r), scale=k), 10)
    IV, RED = '#efe4c8', '#7c2018'
    # ranks run left to right here: green sits at the left and has very little left
    for f, r, kind in [(0, 4, 'king'), (1, 5, 'pawn'), (2, 2, 'camel'), (3, 7, 'pawn')]:
        man(kind, f, r, RED)
    for f, r, kind in [(10, 5, 'king'), (2, 4, 'giraffe'), (3, 5, 'giraffe'), (1, 2, 'rook'), (4, 1, 'rook'), (5, 3, 'camel'), (4, 7, 'camel'), (3, 3, 'pawn'), (5, 6, 'pawn'), (6, 1, 'pawn'), (7, 4, 'pawn'), (7, 7, 'pawn'), (8, 2, 'pawn'), (9, 8, 'pawn'), (8, 6, 'rook'), (9, 4, 'camel')]:
        man(kind, f, r, IV)
    rng = np.random.default_rng(9)
    for i in range(17):        # the pieces he has already lost, lined up by the winner
        kind = ['pawn', 'pawn', 'rook', 'giraffe', 'pawn', 'camel'][i % 6]
        spin(s, CHESSMEN[kind], RED, .35, frame((.40 + (i % 6) * .034, .018, .40 + (i // 6) * .040), scale=1.25), 9)
    person(a, frame((-.72, .0, -.03), yaw=math.pi / 2 - .1), dict(CROSS, chest=(0, .45, .04), head=(0, .705, .16), grip=(.25, .25)), [(.105, .745, .225), (-.105, .735, .230)], [(.27, .40, .25), (-.27, .40, .25)],
           coat='#3f7046', trim='#d9c07a', sash='#b9a46a', hat='turban', hat_color='#e9e4d6', beard=HAIR, skin=0, look=(0, -.42), seed=1)
    person(s, frame((.74, .0, -.03), yaw=-math.pi / 2 + .22), dict(CROSS, chest=(0, .48, -.05), head=(0, .765, -.04), grip=(.6, .5)), [(.06, .33, .20), (-.02, .335, .22)], [(.28, .33, .02), (-.27, .33, .03)],
           coat=Cloth('bandsRust'), trim='#2b2320', sash='#e1d3b1', hat='turban', hat_color='#dcd3e0', beard=GREY, skin=1, look=(.10, -.06), seed=7)
    return [s, a]


def tortoise():
    b, h, l1, l2 = Part('body', (0, 0, 0)), Part('body-head', (0, 0, 0)), Part('body-legsa', (0, 0, 0)), Part('body-legsb', (0, 0, 0))
    m = frame((0, .004, 0), scale=1.75)
    zoo.tortoise(b, m, h, (l1, l2))
    h.pivot = tuple(apply(m, V(0, .055, .085)[None])[0])
    l1.pivot = l2.pivot = tuple(apply(m, V(0, .045, 0)[None])[0])
    # a tiny message, tied on with string
    b.turned([(.0001, -.055), (.012, -.055), (.012, -.055), (.012, .055), (.012, .055), (.0001, .055)], '#eee0bd', .9, 12, m @ frame((0, .152, .0), yaw=1.57, pitch=math.pi / 2))
    b.tube([apply(m, V(x, y, 0)[None])[0] for x, y in ((-.098, .06), (-.080, .115), (-.035, .147), (0, .166), (.035, .147), (.080, .115), (.098, .06))], .0040, '#a3382a', .9, 5)
    return [b, h, l1, l2]


def hoopoe():
    s, b, h = Part(), Part('bird', (0, 1.0, .05)), Part('bird-head', (0, 1.1, .1))
    k = Sculpt(cell=.02, tris=2600, blend=.02).paint(lambda p: srgb('#b9a584') + (srgb('#80705a') - srgb('#b9a584')) * np.clip(.5 + .7 * wobble(p, .13, 5), 0, 1)[:, None], .95)
    k.box((0, .42, 0), (.19, .46, .17), round=.03, relief=lambda p: .010 * wobble(p, .10) + .005 * wobble(p, .03, 2))
    k.box((0, .90, 0), (.25, .055, .23), round=.02, relief=lambda p: .008 * wobble(p, .08, 7))
    k.ball((.24, .02, .14), (.16, .09, .12), relief=lambda p: .010 * wobble(p, .07)).ball((-.25, .02, .08), (.11, .07, .10))
    s.clay(k)
    m = frame((.02, .955, .03), yaw=.95, scale=1.65)
    b.pivot, h.pivot = tuple(m[:3, 3]), tuple(apply(m, V(0, .125, .055)[None])[0])
    zoo.hoopoe(b, m, h)
    for i in range(13):      # the ants have noticed
        t = i / 12
        x, z = .18 - .10 * math.sin(t * 3), .19 - .30 * t
        for q in (-.0052, 0, .0056):
            spin(s, [(.0001, 0), (.0030, .0022), (.0001, .0046)], '#1a110c', .4, (x + q * .5, .9555, z + q), 6)
    return [s, b, h]


def kite():
    s, k, line = Part(), Part('kite', (0, 0, 0)), Part('string', (0, 0, 0))
    m = frame((0, 0, 0), yaw=math.pi, scale=.76)
    pose = dict(STAND, chest=(0, 1.27, -.03), head=(0, 1.54, -.05), knees=[(.11, .51, .06), (-.10, .50, .0)], feet=[(.14, .06, .14), (-.12, .06, -.08)], grip=(.9, .9))
    person(s, m, pose, [(.05, 1.42, .30), (-.10, 1.22, .24)], [(.24, 1.22, .16), (-.28, 1.12, .08)], coat='#b8472f', trim='#e8c777', under='#e9dfc8', sash='#2f5b74', hat='cap', hat_color='#1f5c57', skin=0, look=(0, .62), skirt=.235, seed=3)
    a = apply(m, V(-.10, 1.23, .27)[None])[0]
    s.turned([(.0001, -.075), (.016, -.075), (.016, -.075), (.010, -.045), (.026, -.040), (.030, 0), (.026, .040), (.010, .045), (.016, .075), (.016, .075), (.0001, .075)], '#c9a566', .7, 14, frame(a, yaw=0, roll=math.pi / 2))
    k.sheet(lambda u, v: ((u - .5) * 1.05, (.5 - v) * 1.05, .07 * (1 - (2 * u - 1) ** 2)), 14, 14, picture='kite', rough=.85, m=frame(roll=math.pi / 4))
    k.tube([(0, -.74, -.005), (0, 0, .055), (0, .74, -.005)], .008, '#8a6a3c', segs=5).tube([(-.74, 0, -.01), (0, 0, .045), (.74, 0, -.01)], .008, '#8a6a3c', segs=5)
    tail = [(.05 * math.sin(i * .8), -.74 - i * .15, .02 * math.cos(i)) for i in range(15)]
    k.tube(tail, .006, '#d8ccb0', segs=4)
    for i in range(2, 15, 2):
        x, y, z = tail[i]
        for sg in (1, -1):
            k.sheet(lambda u, v, sg=sg: (x + sg * u * .11, y + (v - .5) * .07 * (.3 + u), z + .02 * u), 3, 2, ('#b3271e', '#1f4a9c', '#d9a441')[i // 2 % 3], .9)
    line.tube([(0, 0, 0), (0, 0, .5), (0, 0, 1)], .0045, '#e8dfca', segs=4)
    return [s, k, line]


def stars():
    s, a = Part(), Part('arm', (0, 0, 0))
    s.sheet(lambda u, v: ((u - .5) * 1.75, .010 + .004 * math.sin(u * 15 + v * 7), (v - .5) * .82), 22, 10, picture='carpetRed', rough=.96, thick=.012)
    m = frame((-.02, .135, .0), yaw=math.pi / 2, scale=.78) @ frame(pitch=math.pi / 2) @ frame((0, -.80, 0))
    flat = dict(hip=(0, .93, 0), chest=(0, 1.27, .01), head=(0, 1.555, .055), knees=[(.10, .52, .19), (-.10, .50, .02)], feet=[(.11, .20, -.04), (-.12, .10, -.03)], toes=[(0, -.7, .7), (0, -.3, 1)], grip=(.3, .6))
    person(s, m, flat, [(.03, 1.03, .165), (-.10, 1.60, -.075)], [(.25, 1.06, .06), (-.33, 1.52, -.04)], coat='#6a4c86', trim='#d9b65c', under='#e9dfc8', sash='#c9803a', hat='cap', hat_color='#7c2a24', skin=2, look=(0, -.10), skirt=.21, seed=6, arms=(False, True))
    k = Sculpt(cell=.011, tris=1500, blend=.03).under(m).paint('#6a4c86').limb((.165, 1.355, .02), (.20, 1.30, .28), .064, .056, relief=lambda p: .006 * wobble(p, .06)).limb((.20, 1.30, .28), (.17, 1.34, .48), .056, .060)
    a.clay(k)
    f = Sculpt(cell=.0055, tris=1200, blend=.010).under(m).paint('#c4916b', .62)
    f.limb((.17, 1.34, .45), (.165, 1.345, .545), .024, .026).limb((.165, 1.345, .54), (.158, 1.345, .585), .031, .027)
    f.path([(.150, 1.362, .59), (.146, 1.366, .635), (.142, 1.368, .675)], [.0105, .0095, .0078], blend=.004)
    f.path([(.170, 1.335, .59), (.176, 1.312, .610), (.176, 1.312, .575)], .0100, blend=.004).path([(.158, 1.325, .59), (.158, 1.302, .606), (.160, 1.306, .570)], .0098, blend=.004)
    a.clay(f)
    a.pivot = tuple(apply(m, V(.165, 1.355, .02)[None])[0])
    p = Sculpt(cell=.014, tris=900).paint('#d9ceb2').ball((-.63, .055, .0), (.12, .055, .20), relief=lambda q: .007 * wobble(q, .07))
    s.clay(p)
    return [s, a]


def empty():
    s, h = Part(), Part('head', (0, .5, .4))
    m = frame((0, 0, 0), yaw=.95)
    zoo.sheep(s, m, h)
    h.pivot = tuple(apply(m, V(0, .56, .44)[None])[0])
    rng = np.random.default_rng(14)
    for _ in range(26):        # the only thing growing here
        a, r = rng.uniform(0, 6.28), rng.uniform(.62, 1.25)
        o = V(math.cos(a) * r, 0, math.sin(a) * r)
        for _ in range(6):
            t, l = rng.uniform(0, 6.28), rng.uniform(.05, .13)
            d = V(math.cos(t) * l * .5, l, math.sin(t) * l * .5)
            s.tube([o, o + d * .6, o + d + V(0, -l * .15, 0)], [.0032, .0024, .0004], tuple(srgb('#8c8a4c') * rng.uniform(.75, 1.2)), .9, 3)
    return [s, h]


# ------------------------------------------------------------------ the builders' yard

GLAZE = {'blue': '#1c3f8f', 'turquoise': '#2b9c9d', 'white': '#ece9dc'}
APOTHEM = .5 / math.tan(math.pi / 10)


def star_shapes(k):
    mid = lambda i: V(math.cos(i * math.pi / 5) * APOTHEM, math.sin(i * math.pi / 5) * APOTHEM)
    corner = lambda i: V(math.cos((i + .5) * math.pi / 5), math.sin((i + .5) * math.pi / 5)) * .5 / math.sin(math.pi / 10)
    notch = V(1.0633135104400502, .3454915028125265)
    turn = lambda p, i: V(p[0] * math.cos(i * math.pi / 5) - p[1] * math.sin(i * math.pi / 5), p[0] * math.sin(i * math.pi / 5) + p[1] * math.cos(i * math.pi / 5))
    star = [q * k * .985 for i in range(10) for q in (mid(i), turn(notch, i))]
    kites = []
    for i in range(10):
        q = [mid(i), corner(i), mid(i + 1), turn(notch, i)]
        c = np.mean(q, 0)
        kites.append([(c + (p - c) * .95) * k for p in q])
    return star, kites


def tile():
    s, a, b = Part(), Part('left', (-.78, 0, 0)), Part('right', (.80, 0, 0))
    m = frame((0, .86, .06), pitch=-1.02)
    s.box((0, -.022, 0), (.98, .030, .98), WOOD, .85, .006, m)
    s.box((0, -.004, 0), (.94, .012, .94), '#b58f60', .95, .004, m)
    k = .235
    star, kites = star_shapes(k)
    s.slab(star, .020, GLAZE['blue'], .10, m, '#b98a5c')
    for i, q in enumerate(kites):
        if i != 2:
            s.slab(q, .020, GLAZE['turquoise'] if i % 2 else GLAZE['white'], .10, m, '#b98a5c')
    for x in (1, -1):       # the easel
        s.box((x * .36, .30, .16), (.055, .60, .055), OLD_WOOD, .9, .006, frame(pitch=0))
        s.box((x * .36, .52, -.30), (.055, 1.10, .055), OLD_WOOD, .9, .006, frame(pitch=.22))
    s.box((0, .45, .30), (.98, .05, .07), OLD_WOOD, .9, .006)
    for i, (x, z, c) in enumerate([(-.28, .52, 'white'), (-.15, .60, 'turquoise'), (.10, .55, 'blue'), (.26, .62, 'white'), (.02, .66, 'turquoise')]):    # chips on the ground
        s.slab([(math.cos(t + i) * .045 * (1 + .3 * math.sin(t * 3 + i)), math.sin(t + i) * .040) for t in np.linspace(0, 6.28, 5)[:-1]], .016, GLAZE[c], .12, frame((x, .002, z), yaw=i), '#b98a5c')
    pose = dict(STAND, chest=(0, 1.25, .05), head=(0, 1.51, .10), grip=(.4, .7))
    ma = frame((-.86, 0, .10), yaw=1.05)
    person(a, ma, pose, [(.05, 1.40, .43), (-.12, 1.22, .36)], [(.26, 1.19, .24), (-.28, 1.06, .16)], coat='#8b8f86', trim='#3f4a4d', sash='#9c4a2a', hat='turban', hat_color='#c9b48a', beard=HAIR, skin=1, look=(.05, -.05), skirt=.235, seed=8)
    # the tenth tile, one side too many
    wrong = [(math.cos(t) * .098, math.sin(t) * .098) for t in np.linspace(.3, .3 + 2 * math.pi, 6)[:-1]]
    a.slab(wrong, .020, GLAZE['turquoise'], .10, frame(apply(ma, V(.05, 1.50, .47)[None])[0], yaw=.35, pitch=-1.35), '#b98a5c')
    shrug = dict(STAND, head=(0, 1.535, .02), grip=(.12, .12))
    person(b, frame((.88, 0, .10), yaw=-1.0), shrug, [(.36, 1.20, .33), (-.36, 1.22, .33)], [(.27, 1.08, .06), (-.27, 1.08, .06)], coat=Cloth('bandsSlate'), trim='#d8c79a', sash='#c09a4a', hat='cap', hat_color='#a33d2a', beard=HAIR, skin=3, look=(-.05, .06), skirt=.235, seed=9)
    return [s, a, b]


def bricks():
    s, d = Part(), Part('dog', (1.02, 0, .10))
    rng = np.random.default_rng(17)
    for r in range(3):
        for c in range(6):
            x, z = (c - 2.9) * .335, (r - 1.0) * .36
            m = frame((x + rng.uniform(-.01, .01), .031, z + rng.uniform(-.01, .01)), yaw=rng.uniform(-.05, .05) + (math.pi if rng.random() < .5 else 0))
            k = rng.uniform(.92, 1.08)
            s.box((0, 0, 0), (.285, .060, .285), (k, k * .985, k * .96), .95, .010, m, {'+y': 'brickPaw', '+z': 'brick', '-z': 'brick', '+x': 'brick', '-x': 'brick'})
    for i in range(9):      # a finished stack behind
        for j in range(4):
            s.box(((j - 1.5) * .29 + (.02 if i % 2 else 0), .031 + i * .062, -.86), (.275, .056, .275), tuple(srgb('#b98458') * rng.uniform(.85, 1.1)), .95, .008)
    zoo.dog(d, frame((1.42, 0, .10), yaw=-.35, scale=.72), lambda p: srgb('#c9a272') + (srgb('#f0e4cd') - srgb('#c9a272')) * (wobble(p, .16, 3) > .25)[:, None], 2)
    d.pivot = (1.42, 0, .10)
    return [s, d]


def bucket(p, at, color, h=.30, r=.165, tilt=None):
    m = frame(at) if tilt is None else frame(at) @ tilt
    prof = [(r * .74, 0), (r * .80, .012), (r, h), (r, h), (r * .95, h), (r * .93, h - .02), (r * .74, .02), (.0001, .02)]
    p.turned(prof, OLD_WOOD, .85, 26, m)
    for y in (.22, .74):
        q = r * (.76 + .24 * y)
        p.turned([(q + .001, h * y - .012), (q + .005, h * y - .010), (q + .007, h * y + .010), (q + .004, h * y + .012)], IRON, .5, 26, m)
    if tilt is None:
        p.turned([(r * .90, h * .86), (r * .4, h * .865), (.0001, h * .865)], color, .06, 26, m)
        for i, a in enumerate((.2, .9, 2.6, 4.4)):     # drips
            l = .06 + .05 * ((i * 7) % 3)
            pts = [apply(m, V(math.sin(a) * (r * q + .003), y, math.cos(a) * (r * q + .003))[None])[0] for q, y in ((1.0, h), (.985, h - l * .5), (.96, h - l))]
            p.tube(pts, [.012, .011, .015], color, .08, 6)
    return m


def cobalt():
    s, d = Part(), Part('dog', (0, 0, .15))
    bucket(s, (-.42, 0, -.20), GLAZE['blue'], .36, .19)
    bucket(s, (.02, 0, -.36), GLAZE['turquoise'], .33, .18)
    bucket(s, (.44, .165, -.12), GLAZE['blue'], .30, .165, frame(yaw=.9, pitch=-math.pi / 2 + .03) @ frame((0, 0, 0)))
    puddle = [(math.cos(t) * (.34 + .07 * math.sin(3 * t + 1) + .03 * math.sin(7 * t)), math.sin(t) * (.20 + .04 * math.sin(4 * t))) for t in np.linspace(0, 6.283, 40)[:-1]]
    s.slab([(x + .36, z + .26) for x, z in puddle], .006, GLAZE['blue'], .05, None, GLAZE['blue'], .012)

    def dyed(p):
        k = np.clip((p[:, 0] - .01 + .10 * wobble(p, .12, 2) + .3 * (p[:, 1] < .07)) * 14, 0, 1)[:, None]
        base = srgb('#d9c39b') * (1 + .08 * wobble(p, .1)[:, None])
        return np.clip(base + (srgb('#1f49a6') * (1 + .12 * wobble(p, .04)[:, None]) - base) * k, 0, 1)
    zoo.dog(d, frame((-.06, .004, .10), yaw=.55, scale=1.0), dyed, 1)
    d.pivot = (0, 0, .1)
    for i, (x, z) in enumerate([(-.42, .55), (-.55, .72), (-.70, .84), (-.88, .98)]):       # he did go for one short walk
        for u, v, r in ((0, .010, .020), (-.022, -.018, .009), (-.008, -.030, .009), (.010, -.030, .009), (.024, -.018, .009)):
            spin(s, [(r, .002), (r * .8, .004), (.0001, .004)], GLAZE['blue'], .3, frame((x, .002, z), yaw=2.4) @ frame((u, 0, v)), 10)
    return [s, d]


# ------------------------------------------------------------------ the madrasa

def astrolabe():
    s, d = Part(), Part('disc', (0, 0, 0))
    s.box((0, .205, -.08), (.98, .41, .44), '#d8d2c4', .6, .018)
    s.box((0, .025, -.06), (1.08, .05, .54), '#c9c1b0', .7, .012)
    person(s, frame((-.06, 0, -.06), yaw=.30), dict(SIT, hip=(0, .53, -.05), chest=(0, .86, .0), head=(0, 1.135, .055), grip=(.7, .35)), [(.255, 1.10, .33), (-.12, .74, .28)], [(.31, .86, .16), (-.28, .74, .06)],
           coat='#2f5f73', trim='#d6b667', under='#efe6d2', sash='#a4552c', hat='turban', hat_color='#eee8da', skin=2, look=(.62, .02), seed=11)
    m = frame((.285, 1.225, .235), yaw=.12, roll=math.pi - .12)
    r = .118
    for z, n in ((.006, 1), (-.006, -1)):
        a = np.linspace(0, 2 * math.pi, 45)[:-1]
        pos = np.concatenate([[[0, 0, z]], np.stack([np.cos(a) * r, np.sin(a) * r, np.full(44, z)], 1)])
        idx = [[0, 1 + i, 1 + (i + 1) % 44] for i in range(44)]
        d.raw(pos, np.tile([0, 0, n], (45, 1)), idx if n > 0 else [t[::-1] for t in idx], '#ffffff', .24, uv('astrolabe', .5 + pos[:, 0] / r * .49, .5 - pos[:, 1] / r * .49), m)
    d.turned([(r - .001, -.008), (r + .003, -.008), (r + .005, 0), (r + .003, .008), (r - .001, .008)], BRASS, .23, 44, m @ frame(pitch=math.pi / 2))
    k = Sculpt(cell=.0042, tris=700, blend=.008).under(m).paint(BRASS, .23)     # the throne and its ring, which belong at the top
    k.box((0, r + .012, 0), (.034, .014, .0045), round=.004).ball((0, r + .030, 0), (.014, .012, .0045)).ball((.026, r + .008, 0), (.010, .010, .0045)).ball((-.026, r + .008, 0), (.010, .010, .0045))
    d.clay(k)
    ring = [apply(m, V(math.sin(t) * .019, r + .056 + math.cos(t) * .019, .002 * math.sin(t))[None])[0] for t in np.linspace(0, 6.283, 17)]
    d.tube(ring, .0032, BRASS, .23, 6)
    d.pivot = tuple(apply(m, V(0, -.10, 0)[None])[0])
    M = frame((-.36, .412, .02), yaw=.3)
    s.box((0, .018, 0), (.17, .034, .23), '#e8d9b4', .9, .003, M).box((0, .036, 0), (.18, .005, .24), '#6b2a22', .6, .002, M).box((0, .002, 0), (.18, .005, .24), '#6b2a22', .6, .002, M)
    return [s, d]


def euclid():
    s, a = Part(), Part('man', (0, .05, -.1))
    s.sheet(lambda u, v: ((u - .5) * 1.25, .012, (v - .5) * 1.0), 6, 6, picture='carpetBlue', rough=.96, thick=.014)
    person(a, frame((0, .010, -.05), yaw=.10), dict(CROSS, chest=(0, .46, .0), head=(.03, .705, .115), grip=(.2, .3)), [(.15, .215, .27), (-.16, .22, .27)], [(.29, .30, .06), (-.29, .30, .06)],
           coat='#8d6a43', trim='#e2cf9f', under='#f0e7d3', sash='#36566b', hat='turban', hat_color='#e7dfc9', skin=0, look=(.12, -.78), shut=True, seed=13)
    M = frame((0, .235, .285), yaw=.10, pitch=.34)
    for sg, pic in ((-1, 'euclid'), (1, 'ledger')):
        a.sheet(lambda u, v, sg=sg: (((u - 1) if sg < 0 else u) * .185, .020 + .030 * math.sin((1 - u if sg < 0 else u) * math.pi) ** .8 - .012 * (1 - u if sg < 0 else u), (v - .5) * .26), 12, 4, picture=pic if pic == 'euclid' else 'white', color='#ffffff' if pic == 'euclid' else '#ecdcb6', rough=.9, m=M)
    a.box((0, .006, 0), (.385, .010, .275), '#6b2a22', .6, .003, M)
    for i in range(4):      # the other twelve books are waiting
        k = frame((-.52, .018 + i * .046, .16), yaw=.3 - i * .17)
        s.box((0, .022, 0), (.17, .038, .23), '#e8d9b4', .9, .003, k).box((0, .003, 0), (.18, .005, .24), ('#2c4a63', '#3f5a3c', '#7a5326', '#6b2a22')[i], .6, .002, k).box((0, .042, 0), (.18, .005, .24), ('#2c4a63', '#3f5a3c', '#7a5326', '#6b2a22')[i], .6, .002, k)
    spin(s, [(.030, 0), (.036, .014), (.040, .030), (.028, .046), (.020, .050), (.020, .050), (.016, .046), (.0001, .030)], '#2b8f92', .14, (.50, .018, .20), 20)
    s.tube([(.50, .055, .20), (.545, .16, .17)], [.0028, .0036], '#c2a566', .8, 5)
    return [s, a]


def shoes():
    s = Part()
    base = Sculpt(cell=.0095, tris=620, blend=.03, soft=.003).paint('#ffffff', .62)
    base.limb((0, .045, -.085), (0, .042, .02), .042, .043).limb((0, .040, .02), (0, .030, .115), .046, .028)
    base.path([(0, .030, .115), (0, .038, .150), (0, .066, .160)], [.022, .013, .006], blend=.014)
    base.cut_ball((0, .100, -.050), (.032, .072, .066), .008)
    base.paint((.32, .24, .18), .8).ball((0, .008, .015), (.046, .012, .135), blend=.003)
    k = base.mesh()
    dark = np.linalg.norm(k['col'][:, :3] - 1, axis=1) > .5
    colors = ['#7b3a22', '#3a2a22', '#a8772f', '#2f5560', '#8c2c22', '#5d6b3b', '#6a4a30', '#27384f']
    rng = np.random.default_rng(23)

    def one(x, z, yaw, c, left, tip=0.0):
        m = frame((x, .001 + (.045 if tip else 0), z), yaw=yaw, roll=tip) @ np.diag([-1.0 if left else 1.0, 1, 1, 1])
        col = np.where(dark[:, None], srgb('#4a3626'), srgb(c))
        inside = (k['pos'][:, 1] < .07) & (np.abs(k['pos'][:, 0]) < .03) & (np.abs(k['pos'][:, 2] + .05) < .06) & (k['nor'][:, 1] > .3) & ~dark
        col = np.where(inside[:, None], col * .45, col)
        s.raw(k['pos'], k['nor'], k['idx'], '#ffffff', .62, None, m)
        s.chunks[-1]['col'][:, :3] = col
    i = 0
    for row, n in ((0, 4), (1, 3)):
        for c in range(n):
            x, z = (c - (n - 1) / 2) * .36, row * .42 - .10
            y = math.pi + rng.uniform(-.14, .14)
            w = .056 + rng.uniform(0, .008)
            one(x - w, z, y, colors[i], True)
            one(x + w, z + rng.uniform(-.03, .03), y + rng.uniform(-.12, .12), colors[i], False)
            i += 1
    one(.78, .36, 2.2, colors[7], True, 0)
    return [s]


SCENES = dict(cat=cat, raisins=raisins, bowl=bowl, astrolabe=astrolabe, tile=tile, donkey=donkey, kite=kite, chess=chess, empty=empty, hoopoe=hoopoe, water=water, euclid=euclid,
              goat=goat, melon=melon, parrot=parrot, helmet=helmet, scales=scales, bricks=bricks, cobalt=cobalt, tortoise=tortoise, bread=bread, shoes=shoes, kittens=kittens, stars=stars)

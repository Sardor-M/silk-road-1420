"""The animals. Each function adds one to a Part (or to several, when something moves). +Z is forward, feet at y = 0."""
import math
import numpy as np
from sculpt import Sculpt, V, frame, srgb, wobble

EYE = '#14100d'


def fur(amount=.0035, size=.02, seed=0.0):
    return lambda p: amount * (wobble(p, size, seed) + .6 * wobble(p, size * .4, seed + 4))


def feathers(amount, step):
    """Rows of small overlapping edges, from front to back."""
    return lambda p: amount * (((p[:, 2] * -1 + .4 * np.abs(p[:, 0]) + p[:, 1] * .3) / step) % 1 - .5)


def tabby(p):
    base, dark, pale = srgb('#b8763a'), srgb('#7a4219'), srgb('#ecd6b4')
    w = np.sin(p[:, 0] * 62 + p[:, 2] * 38 + 2.0 * wobble(p, .09, 2)) + .35 * wobble(p, .03, 1)
    k = np.clip((w - .35) * 3, 0, 1)[:, None]
    c = base + (dark - base) * k * .8
    low = np.clip((.045 - p[:, 1]) / .03, 0, 1)[:, None]
    return c + (pale - c) * low


def cat_head(s, m, coat, muzzle='#efe0c6', shut=True, ear='#c98a76'):
    s.under(m).paint(coat)
    s.ball((0, 0, 0), (.048, .043, .045), blend=.03)
    s.ball((0, -.012, .030), (.024, .017, .020), blend=.018)
    for x in (1, -1):
        s.paint(coat).limb((x * .030, .026, -.002), (x * .037, .060, -.006), .019, .005, blend=.010)
        s.paint(ear).limb((x * .030, .030, .010), (x * .035, .050, .004), .009, .003, blend=.003)
        s.paint(muzzle).ball((x * .009, -.016, .044), (.012, .009, .010), blend=.006)
        if shut:
            s.paint('#3a2212').path([(x * .012, .003, .0415), (x * .021, -.0015, .0390), (x * .030, .004, .0320)], .0020, blend=.001)
        else:
            s.paint('#b9b24a', .15).ball((x * .020, .005, .0375), (.0098, .0098, .006), blend=.001)
            s.paint(EYE, .1).ball((x * .0205, .005, .0425), (.0032, .0082, .0028), blend=.0005)
    s.paint('#b9695a', .5).ball((0, -.007, .0515), (.0055, .0042, .004), blend=.002)
    for x in (1, -1):
        for k in (-1, 0, 1):
            s.paint('#f7f1e4').path([(x * .012, -.015 + k * .003, .050), (x * .052, -.018 + k * .010, .046)], [.0010, .0007], blend=.0)
    return s


def sleeping_cat(part, m, coat=tabby):
    """Paws tucked in, chin down, tail brought round."""
    s = Sculpt(cell=.0062, tris=3600, blend=.03, soft=.003).under(m).paint(coat)
    s.ball((0, .078, -.02), (.082, .078, .150), blend=.05, relief=fur(.0020, .013))
    s.ball((0, .070, -.105), (.094, .072, .085), blend=.05, relief=fur(.0020, .013))
    s.ball((0, .066, .085), (.066, .062, .070), blend=.04)
    for x in (1, -1):
        s.ball((x * .070, .048, -.085), (.036, .046, .066), blend=.018)
        s.limb((x * .040, .024, .070), (x * .024, .017, .175), .023, .017, blend=.012)
    s.path([(.02, .040, -.185), (.095, .030, -.170), (.128, .025, -.070), (.118, .023, .040), (.080, .021, .125)], [.023, .024, .023, .021, .012], blend=.010, relief=fur(.0022, .010))
    cat_head(s, m @ frame((-.006, .066, .158), yaw=-.22, pitch=-.16, roll=.10, scale=1.12), coat)
    part.clay(s)


def kitten(part, m, coat='#6f665c'):
    s = Sculpt(cell=.0056, tris=2300, blend=.02, soft=.002).under(m).paint(coat)
    s.limb((0, -.10, -.02), (0, -.035, -.012), .044, .034, relief=fur(.002, .012))
    for x in (1, -1):
        s.limb((x * .040, -.075, .010), (x * .042, -.036, .030), .013, .012).ball((x * .042, -.030, .036), (.013, .010, .015), blend=.008)
    cat_head(s, m @ frame(scale=.92), coat, shut=False)
    part.clay(s)


def dog(part, m, coat, seed=0.0):
    """A lean town dog, flat out: chin on its paws, hind leg to one side."""
    s = Sculpt(cell=.0125, tris=3400, blend=.05, soft=.005).under(m).paint(coat)
    s.path([(0, .150, .16), (.0, .160, .0), (.02, .145, -.20)], [.128, .118, .112], blend=.05, relief=fur(.003, .03, seed))
    s.limb((0, .165, .20), (0, .150, .34), .092, .068, blend=.05)
    for x, z in ((1, .02), (-1, .0)):
        s.path([(x * .100, .100, .17), (x * .112, .045, .10 + z), (x * .092, .034, .36), (x * .080, .030, .455 + z)], [.058, .042, .030, .030], blend=.02)
    s.path([(.10, .110, -.21), (.185, .075, -.07), (.200, .042, -.20), (.205, .030, -.02)], [.088, .062, .032, .025], blend=.025)
    s.path([(-.085, .100, -.21), (-.135, .060, -.10), (-.150, .034, -.20), (-.150, .028, -.06)], [.082, .055, .030, .024], blend=.025)
    s.path([(.01, .120, -.30), (-.06, .045, -.40), (-.18, .028, -.41), (-.27, .024, -.33)], [.036, .026, .022, .010], blend=.02, relief=fur(.004, .02))
    part.clay(s)
    h = Sculpt(cell=.0085, tris=2000, blend=.03, soft=.003).under(m @ frame((.0, .128, .395), yaw=.16, pitch=-.16, roll=.06)).paint(coat)
    h.limb((0, .03, -.09), (0, .012, -.01), .068, .064)
    h.ball((0, .012, .0), (.066, .060, .070))
    h.limb((0, -.008, .05), (0, -.022, .135), .041, .029, blend=.03)
    for x in (1, -1):
        h.path([(x * .044, .055, -.020), (x * .080, .046, .000), (x * .092, -.005, .018)], [.025, .023, .011], blend=.012)
        h.paint('#1b130f').path([(x * .018, .030, .058), (x * .032, .025, .052), (x * .044, .029, .038)], .0036, blend=.002).paint(coat)
    h.paint('#1c1614', .35).ball((0, -.010, .163), (.016, .013, .012), blend=.004)
    h.paint('#3b2a20').path([(.030, -.036, .085), (0, -.040, .150), (-.030, -.036, .085)], .0026, blend=.002)
    part.clay(h)


def sparrow(body, m, wings=None, head=None, plump=1.0):
    """About 15 cm. Pass a head part to let it peck."""
    s = Sculpt(cell=.0042, tris=1150, blend=.014, soft=.0016).under(m)
    back = lambda p: srgb('#8a5c36') + (srgb('#3b2617') - srgb('#8a5c36')) * (np.sin(p[:, 0] * 520) > .35)[:, None] * .75
    s.paint('#cdbfa8').ball((0, .055, 0), (.030 * plump, .031 * plump, .043), relief=feathers(.0008, .008))
    s.paint(back).ball((0, .066, -.010), (.026 * plump, .023, .043))
    for x in (1, -1):
        s.paint(back).limb((x * .024, .062, .012), (x * .012, .054, -.062), .013, .004, blend=.006)
        s.paint('#efe6d2').path([(x * .032, .062, .008), (x * .029, .056, -.012)], .0024, blend=.001)
        s.paint('#a8755b', .6).path([(x * .010, .030, .004), (x * .012, .002, .008)], .0022, blend=.003)
        s.path([(x * .012, .002, -.006), (x * .012, .002, .022)], .0018, blend=.001)
    s.paint('#4b3222').path([(0, .054, -.040), (0, .048, -.088)], [.010, .008], blend=.008)
    part = head or body
    h = Sculpt(cell=.0036, tris=850, blend=.008, soft=.0012).under(m)
    h.paint('#cdbfa8').limb((0, .070, .018), (0, .086, .026), .022, .019)
    h.paint('#7d4a28').ball((0, .096, .024), (.0195, .0150, .0205))
    for x in (1, -1):
        h.paint('#efe8d8').ball((x * .013, .086, .030), (.009, .008, .010), blend=.002)
        h.paint('#1a120d').ball((x * .0175, .086, .024), (.0034, .0050, .0050), blend=.001)
        h.paint(EYE, .1).ball((x * .0155, .0935, .036), .0030, blend=.0008)
    h.paint('#1a120d').ball((0, .076, .042), (.0095, .012, .006), blend=.003)
    h.paint('#4a4038', .4).limb((0, .089, .041), (0, .086, .057), .0060, .0012, blend=.003)
    body.clay(s)
    part.clay(h)


def pigeon(body, m, head):
    s = Sculpt(cell=.0072, tris=2300, blend=.03, soft=.003).under(m)
    grey = lambda p: srgb('#8d95a1') + (srgb('#c4c8cc') - srgb('#8d95a1')) * np.clip((.10 - p[:, 1]) / .06, 0, 1)[:, None]
    s.paint(grey).ball((0, .115, 0), (.062, .062, .095), relief=feathers(.0012, .016))
    s.limb((0, .13, .055), (0, .17, .078), .047, .034)
    for x in (1, -1):
        s.paint('#a3aab3').limb((x * .050, .122, .030), (x * .020, .105, -.120), .030, .008, blend=.01)
        for z in (-.035, -.062):
            s.paint('#2c3038').path([(x * .058, .135, z), (x * .052, .098, z - .018)], .0062, blend=.001)
        s.paint('#b04a3e', .6).path([(x * .024, .060, .01), (x * .026, .004, .016)], .0046, blend=.006).path([(x * .026, .004, -.012), (x * .026, .004, .046)], .0036, blend=.002)
    s.paint('#4b515c').path([(0, .100, -.08), (0, .082, -.175)], [.030, .024], blend=.02)
    body.clay(s)
    h = Sculpt(cell=.0056, tris=1300, blend=.016, soft=.002).under(m)
    neck = lambda p: srgb('#4f7a6c') + (srgb('#7a4f86') - srgb('#4f7a6c')) * (.5 + .5 * np.sin(p[:, 1] * 130 + p[:, 0] * 60))[:, None]
    h.paint(neck, .32).limb((0, .158, .066), (0, .205, .086), .036, .024)
    h.paint('#7d8794').ball((0, .232, .094), (.024, .024, .028))
    for x in (1, -1):
        h.paint('#d9662f', .2).ball((x * .0215, .235, .101), .0056, blend=.001)
        h.paint(EYE, .1).ball((x * .0248, .235, .102), .0032, blend=.0005)
    h.paint('#e9e4da').ball((0, .232, .122), (.007, .005, .006), blend=.003)
    h.paint('#4a4440', .5).limb((0, .228, .118), (0, .220, .142), .0062, .0020, blend=.002)
    head.clay(h)


def hoopoe(body, m, head):
    s = Sculpt(cell=.0055, tris=2200, blend=.02, soft=.002).under(m)
    pink = '#d69a6b'

    def barred(p):
        k = (np.sin((p[:, 2] - .25 * np.abs(p[:, 0])) * 190) > 0)[:, None]
        return srgb('#1b1714') * k + srgb('#f2ead9') * (1 - k)
    s.paint(pink).ball((0, .085, .005), (.036, .038, .062))
    s.limb((0, .10, .04), (0, .135, .058), .028, .021)
    for x in (1, -1):
        s.paint(barred).limb((x * .031, .093, .018), (x * .014, .080, -.090), .024, .008, blend=.008)
        s.paint('#6b5a4c', .6).path([(x * .014, .050, .006), (x * .015, .003, .010)], .0030, blend=.004).path([(x * .015, .003, -.012), (x * .015, .003, .032)], .0024, blend=.001)
    s.paint(barred).path([(0, .078, -.055), (0, .066, -.150)], [.017, .015], blend=.01)
    body.clay(s)
    h = Sculpt(cell=.0040, tris=2200, blend=.010, soft=.0014).under(m).paint(pink)
    h.limb((0, .128, .056), (0, .150, .068), .022, .018)
    h.ball((0, .160, .074), (.0185, .0185, .023))
    h.paint('#2b2523', .4).path([(0, .160, .094), (0, .156, .122), (0, .143, .152)], [.0050, .0036, .0014], blend=.003)
    for x in (1, -1):
        h.paint(EYE, .1).ball((x * .0168, .1625, .080), .0034, blend=.0006)
    for k in range(7):   # the crest, half open
        a = -.15 + k * .24
        tip = V(0, .172 + math.cos(a) * .062, .072 - math.sin(a) * .062)
        root = V(0, .172, .072 - k * .003)
        h.paint(pink).path([root, root + (tip - root) * .8], [.0050, .0062], blend=.0015)
        h.paint('#191412').ball(tuple(tip), (.0045, .0075, .0075), blend=.001)
    head.clay(h)


def parrot(body, m, head):
    """An Indian ringneck."""
    g = lambda p: srgb('#5d9c3c') + (srgb('#a5c659') - srgb('#5d9c3c')) * np.clip((p[:, 2] - .0) / .05, 0, 1)[:, None]
    s = Sculpt(cell=.0055, tris=1800, blend=.02, soft=.002).under(m).paint(g)
    s.ball((0, .075, .0), (.036, .055, .036), frame(pitch=.35), relief=feathers(.0009, .010))
    for x in (1, -1):
        s.paint('#3f7d2c').limb((x * .030, .095, .002), (x * .012, .020, -.045), .017, .005, blend=.006)
        s.paint('#a89488', .6).path([(x * .014, .028, .016), (x * .015, .004, .020)], .0052, blend=.004)
    s.paint('#4a8f58').path([(0, .040, -.025), (0, -.060, -.062), (0, -.165, -.085)], [.013, .010, .004], blend=.01)
    body.clay(s)
    h = Sculpt(cell=.0045, tris=1600, blend=.012, soft=.0015).under(m).paint('#6cab45')
    h.limb((0, .112, .014), (0, .142, .022), .029, .025)
    h.ball((0, .158, .026), (.026, .026, .028))
    h.paint('#1a1614').ring((0, .138, .020), .0245, .0036, frame(pitch=.2), blend=.001)
    h.paint('#d4707c').ring((0, .1325, .019), .0265, .0036, frame(pitch=.2), blend=.001)
    h.paint('#c2222a', .3).path([(0, .162, .048), (0, .155, .066), (0, .140, .064)], [.0115, .0095, .0030], blend=.004)
    for x in (1, -1):
        h.paint('#f0e6c8', .3).ball((x * .0222, .164, .036), .0052, blend=.001)
        h.paint(EYE, .1).ball((x * .0252, .164, .037), .0031, blend=.0005)
    head.clay(h)


def hen(body, m, head):
    s = Sculpt(cell=.0085, tris=2600, blend=.045, soft=.004).under(m)

    def rust(p):
        k = np.clip(.5 + .5 * np.sin(p[:, 2] * 150 + 3 * wobble(p, .05)), 0, 1)[:, None]
        return srgb('#93512a') + (srgb('#c27a41') - srgb('#93512a')) * k
    s.paint(rust).ball((0, .10, -.01), (.098, .085, .125), relief=feathers(.0026, .024))
    s.limb((0, .13, .07), (0, .205, .095), .060, .036)
    for x in (1, -1):
        s.ball((x * .082, .105, -.015), (.030, .055, .090), blend=.012, relief=feathers(.0024, .022))
    s.paint('#3a2416')
    for k in range(5):
        s.path([(0, .13, -.09), ((k - 2) * .014, .215, -.150 - abs(k - 2) * .004)], [.030, .013], blend=.012)
    body.clay(s)
    h = Sculpt(cell=.0056, tris=1700, blend=.014, soft=.0018).under(m).paint('#b8713a')
    h.limb((0, .190, .092), (0, .240, .106), .036, .025)
    h.ball((0, .256, .112), (.024, .025, .028))
    h.paint('#b81f1c', .5)
    for k in range(4):
        h.path([(0, .274, .130 - k * .013), (0, .291 - abs(k - 1.2) * .004, .130 - k * .015)], [.0066, .0058], blend=.003)
    for x in (1, -1):
        h.ball((x * .008, .228, .134), (.0055, .013, .0065), blend=.003)
        h.ball((x * .020, .254, .122), (.006, .010, .010), blend=.004)
        h.paint('#d98a2b', .2).ball((x * .0232, .262, .124), .0045, blend=.0008).paint(EYE, .1).ball((x * .0258, .262, .1245), .0026, blend=.0004).paint('#b81f1c', .5)
    h.paint('#d8b060', .4).limb((0, .253, .134), (0, .247, .158), .0085, .0018, blend=.002)
    head.clay(h)


def hedgehog(body, m, head):
    def spiny(p):
        k = np.clip(.5 + .5 * np.sin(p[:, 0] * 420) * np.sin(p[:, 2] * 380 + p[:, 1] * 300), 0, 1)[:, None]
        return srgb('#3d2c1f') + (srgb('#c9b28c') - srgb('#3d2c1f')) * k ** 2
    s = Sculpt(cell=.0050, tris=3600, blend=.02, soft=.002).under(m).paint(spiny)
    s.ball((0, .062, -.01), (.066, .060, .088), relief=lambda p: -.0055 * np.abs(np.sin(p[:, 0] * 210 + np.sin(p[:, 2] * 60)) * np.sin(p[:, 2] * 200 + p[:, 1] * 160)) ** .7)
    s.paint('#8f7657').ball((0, .035, .02), (.052, .034, .072), blend=.008)
    for x in (1, -1):
        for z in (.045, -.055):
            s.limb((x * .036, .025, z), (x * .038, .008, z + .012), .012, .010, blend=.008)
    body.clay(s)
    # spikes that break the outline
    rng = np.random.default_rng(4)
    for _ in range(130):
        a, b = rng.uniform(-1.35, 1.35), rng.uniform(-1.1, 1.0)
        n = V(math.sin(a) * math.cos(b), math.cos(a) * math.cos(b), math.sin(b))
        p = V(n[0] * .062, .062 + n[1] * .056, -.01 + n[2] * .084)
        d = n + V(0, .1, -.5)
        d /= np.linalg.norm(d)
        body.tube([p, p + d * .012, p + d * .024], [.0016, .0014, .0003], color='#cdb892' if rng.random() < .6 else '#4a3626', segs=3, m=m)
    h = Sculpt(cell=.0042, tris=1300, blend=.012, soft=.0014).under(m).paint('#a98c68')
    h.limb((0, .050, .055), (0, .040, .092), .034, .020).limb((0, .038, .090), (0, .035, .122), .015, .0065)
    h.paint('#17110e', .25).ball((0, .037, .129), (.0072, .0062, .0062), blend=.001)
    for x in (1, -1):
        h.ball((x * .0170, .052, .093), .0044, blend=.0008)
        h.paint('#8a6c4e').ball((x * .030, .068, .066), (.010, .011, .006), blend=.004).paint('#17110e', .25)
    head.clay(h)


def tortoise(shell, m, head, legs):
    """legs: two parts, each holding a diagonal pair."""
    def plates(p):
        u = p[:, 2] / .062
        row = np.round(u)
        v = (p[:, 0] + .031 * (row % 2)) / .062
        edge = np.maximum(np.abs(u - row), np.abs(v - np.round(v)) * 1.05)
        k = np.clip((edge - .30) / .16, 0, 1)[:, None]
        return srgb('#b0924e') + (srgb('#4a3820') - srgb('#b0924e')) * k

    def ridges(p):
        u = p[:, 2] / .062
        row = np.round(u)
        v = (p[:, 0] + .031 * (row % 2)) / .062
        return .0030 * np.clip((np.maximum(np.abs(u - row), np.abs(v - np.round(v))) - .36) / .12, 0, 1)
    s = Sculpt(cell=.0070, tris=3800, blend=.02, soft=.003).under(m).paint(plates, .55)
    s.ball((0, .070, 0), (.092, .072, .112), relief=ridges, blend=.004)
    s.paint('#8d7443', .6).ring((0, .058, 0), .094, .011, frame(), squash=1.0, blend=.006)
    s.paint('#a8925e', .7).ball((0, .048, 0), (.080, .028, .100), blend=.008)
    shell.clay(s)
    skin = lambda p: srgb('#8f8256') + (srgb('#5d5236') - srgb('#8f8256')) * (.5 + .5 * np.sin(p[:, 0] * 500) * np.sin(p[:, 1] * 480))[:, None] * .7
    h = Sculpt(cell=.0050, tris=1300, blend=.012, soft=.002).under(m).paint(skin, .7)
    h.limb((0, .050, .08), (0, .070, .135), .023, .018)
    h.ball((0, .078, .152), (.021, .019, .027))
    for x in (1, -1):
        h.paint(EYE, .1).ball((x * .0180, .084, .160), .0038, blend=.0008)
    h.paint('#4b4129').path([(.017, .070, .163), (0, .069, .1785), (-.017, .070, .163)], .0014, blend=.001)
    head.clay(h)
    for part, pairs in zip(legs, (((1, 1), (-1, -1)), ((-1, 1), (1, -1)))):
        for x, z in pairs:
            l = Sculpt(cell=.0062, tris=480, blend=.01, soft=.002).under(m).paint(skin, .75)
            l.path([(x * .060, .046, z * .068), (x * .094, .036, z * .084), (x * .100, .010, z * .092)], [.024, .021, .018])
            part.clay(l)


def wool(p):
    return .012 * np.abs(np.sin(p[:, 0] * 62 + 2 * np.sin(p[:, 1] * 30)) * np.sin(p[:, 2] * 58 + 2 * np.sin(p[:, 0] * 34)) * np.sin(p[:, 1] * 66)) ** .5 * -1


def sheep(body, m, head):
    """A fat-tailed sheep, lying down."""
    s = Sculpt(cell=.015, tris=5200, blend=.06, soft=.006).under(m)
    c = lambda p: srgb('#7a5a3c') + (srgb('#a98660') - srgb('#7a5a3c')) * np.clip(.5 + .7 * wobble(p, .08), 0, 1)[:, None]
    s.paint(c, .97).ball((0, .235, 0), (.27, .245, .43), relief=wool)
    s.ball((.02, .19, -.42), (.21, .17, .14), relief=wool)
    s.limb((0, .32, .30), (.0, .56, .44), .16, .105, relief=wool)
    s.paint('#33241a', .85)
    s.path([(.19, .07, .24), (.23, .045, .42), (.17, .040, .22)], [.055, .038, .032], blend=.02)
    s.path([(-.17, .07, .26), (-.16, .042, .56), (-.15, .038, .62)], [.055, .036, .036], blend=.02)
    s.path([(.22, .08, -.20), (.30, .045, -.02), (.29, .036, .06)], [.06, .036, .034], blend=.02)
    body.clay(s)
    h = Sculpt(cell=.0095, tris=2200, blend=.03, soft=.003).under(m).paint('#33241a', .85)
    h.limb((0, .60, .46), (0, .655, .52), .088, .070)
    h.limb((0, .665, .53), (0, .605, .69), .066, .040)
    h.ball((0, .59, .70), (.036, .030, .030))
    h.paint(c, .97).ball((0, .725, .49), (.066, .040, .066), relief=lambda p: wool(p) * .6)
    for x in (1, -1):
        h.paint('#3d2b1f', .85).path([(x * .060, .690, .50), (x * .135, .655, .49), (x * .175, .585, .50)], [.026, .030, .016], blend=.012)
        h.paint('#8a6a2c', .12).ball((x * .057, .672, .580), (.010, .0095, .0125), blend=.003).paint(EYE, .1).ball((x * .0645, .672, .583), (.0048, .0045, .0095), blend=.0005)
        h.paint('#120d0a').ball((x * .016, .598, .727), (.0075, .005, .006), blend=.003)
    h.path([(.026, .580, .715), (0, .574, .729), (-.026, .580, .715)], .0032, blend=.001)
    head.clay(h)


def goat(body, m, head, coat='#d8cfc0', patch='#4a3527'):
    c = lambda p: srgb(patch) + (srgb(coat) - srgb(patch)) * np.clip(.5 + 2.4 * (wobble(p, .34, 1.4) + .1), 0, 1)[:, None]
    s = Sculpt(cell=.0135, tris=4200, blend=.06, soft=.005).under(m).paint(c, .95)
    shag = lambda p: .006 * np.sin(p[:, 0] * 90 + p[:, 2] * 70 + 3 * np.sin(p[:, 1] * 22)) * np.clip((.62 - p[:, 1]) / .2, 0, 1) + .003 * wobble(p, .03)
    s.ball((0, .55, .0), (.150, .175, .340), relief=shag)
    s.ball((0, .57, .22), (.125, .165, .150), relief=shag)
    s.limb((0, .64, .28), (0, .83, .40), .098, .068, relief=shag)
    for x in (1, -1):
        s.path([(x * .085, .50, .22), (x * .088, .27, .235), (x * .088, .055, .225)], [.062, .036, .027], blend=.05)
        s.path([(x * .090, .52, -.24), (x * .098, .33, -.215), (x * .095, .20, -.285), (x * .095, .055, -.270)], [.092, .050, .032, .027], blend=.05)
        s.paint('#2a201a', .6)
        for z in (.236, -.258):
            s.limb((x * .091, .046, z), (x * .091, .016, z + .010), .030, .034, blend=.006)
        s.paint(c, .95)
    s.path([(0, .67, -.32), (0, .735, -.385), (0, .715, -.42)], [.034, .024, .012], blend=.02)
    body.clay(s)
    h = Sculpt(cell=.0085, tris=2600, blend=.028, soft=.003).under(m).paint(c, .9)
    h.limb((0, .80, .385), (0, .90, .455), .070, .060)
    h.limb((0, .905, .46), (0, .845, .610), .056, .035)
    h.ball((0, .832, .622), (.031, .027, .026))
    h.paint(coat).path([(0, .800, .600), (0, .740, .590), (0, .690, .600)], [.020, .017, .004], blend=.012)
    for x in (1, -1):
        h.paint('#5a4433').path([(x * .050, .915, .435), (x * .115, .890, .425), (x * .155, .835, .430)], [.021, .025, .011], blend=.010)
        h.paint('#5c5044', .6).path([(x * .026, .950, .440), (x * .042, 1.045, .395), (x * .075, 1.110, .300), (x * .105, 1.095, .215)], [.022, .019, .014, .005], blend=.008, relief=lambda p: .0022 * np.sin(p[:, 1] * 260 - p[:, 2] * 260))
        h.paint('#c9a24c', .15).ball((x * .048, .898, .505), (.0115, .0120, .0140), blend=.003).paint(EYE, .1).ball((x * .0565, .898, .508), (.0048, .0042, .0090), blend=.0005)
        h.paint('#2a1a14').ball((x * .013, .842, .646), (.006, .0045, .005), blend=.003)
    h.path([(.024, .820, .632), (0, .815, .646), (-.024, .820, .632)], .0028, blend=.001)
    head.clay(h)


def donkey(body, m, head, ears):
    def coat(p):
        c = srgb('#7f7469') + (srgb('#d8cfc0') - srgb('#7f7469')) * np.clip((.60 - p[:, 1]) / .14, 0, 1)[:, None] * (np.abs(p[:, 0]) < .19)[:, None] * (p[:, 1] > .50)[:, None]
        cross = np.exp(-(p[:, 0] / .016) ** 2) * (p[:, 1] > .85) + np.exp(-((p[:, 2] - .24) / .020) ** 2) * (p[:, 1] > .70)
        return c * (1 - .62 * np.clip(cross, 0, 1))[:, None]
    s = Sculpt(cell=.019, tris=4800, blend=.09, soft=.006).under(m).paint(coat, .95)
    s.ball((0, .78, 0), (.205, .225, .47), relief=fur(.004, .05))
    s.ball((0, .80, .30), (.170, .225, .19)).ball((0, .84, -.32), (.185, .205, .20))
    s.limb((0, .88, .38), (0, 1.13, .60), .150, .100)
    for x in (1, -1):
        s.path([(x * .110, .70, .32), (x * .112, .40, .33), (x * .112, .09, .33)], [.090, .050, .036], blend=.06)
        s.path([(x * .118, .74, -.36), (x * .128, .46, -.33), (x * .124, .30, -.415), (x * .122, .09, -.395)], [.125, .066, .043, .036], blend=.06)
        s.paint('#2b2420', .55)
        for z in (.34, -.385):
            s.limb((x * .116, .085, z), (x * .117, .022, z + .018), .038, .052, blend=.008)
        s.paint(coat, .95)
    s.path([(0, .90, -.49), (0, .70, -.56), (0, .50, -.555)], [.034, .020, .018], blend=.02).paint('#2f2823').ball((0, .43, -.55), (.030, .085, .030), blend=.015, relief=fur(.006, .02))
    s.path([(0, 1.01, .345), (0, 1.13, .44), (0, 1.235, .56)], [.028, .032, .028], blend=.012, relief=fur(.007, .02))
    body.clay(s)
    h = Sculpt(cell=.0125, tris=2700, blend=.045, soft=.004).under(m).paint(coat, .92)
    h.limb((0, 1.10, .575), (0, 1.20, .650), .100, .092)
    h.limb((0, 1.20, .66), (0, 1.02, .885), .090, .060)
    h.paint('#e2dbcf').ball((0, .990, .915), (.058, .054, .056), blend=.03)
    h.paint('#3b322c').path([(.036, .975, .945), (0, .966, .967), (-.036, .975, .945)], .0045, blend=.001)
    for x in (1, -1):
        h.paint('#ddd5c7').ball((x * .070, 1.160, .720), (.028, .034, .036), blend=.012)
        h.paint(EYE, .08).ball((x * .086, 1.160, .727), (.014, .0175, .019), blend=.003)
        h.paint('#6d6259').limb((x * .062, 1.178, .725), (x * .088, 1.182, .722), .012, .010, blend=.006)
        h.paint('#2b2420').ball((x * .028, 1.005, .957), (.011, .014, .010), blend=.006)
    head.clay(h)
    for x, part in zip((1, -1), ears):
        e = Sculpt(cell=.0095, tris=900, blend=.012, soft=.003).under(m).paint('#776c61', .95)
        e.path([(x * .052, 1.265, .620), (x * .080, 1.375, .590), (x * .098, 1.490, .575)], [.032, .044, .016])
        e.paint('#d6c6b2').path([(x * .058, 1.285, .650), (x * .082, 1.375, .630), (x * .096, 1.460, .600)], [.010, .022, .008], blend=.004)
        part.clay(e)

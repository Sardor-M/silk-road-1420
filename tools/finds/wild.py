"""Animals of the road: river, steppe, inn and gorge. As in animals.py, +Z is forward and feet stand at y = 0."""
import math
import numpy as np
from sculpt import Sculpt, V, frame, srgb
from animals import EYE, cat_head, feathers, fur


def eyes(s, x, y, z, r, color='#17110d'):
    for sg in (1, -1):
        s.paint(color, .1).ball((sg * x, y, z), r, blend=.0006)


def sitting_dog(body, m, head, coat, seed=0.0):
    """Upright on its haunches, about 62 cm to the ears, looking straight ahead."""
    s = Sculpt(cell=.0125, tris=3000, blend=.05, soft=.005).under(m).paint(coat)
    s.path([(0, .13, -.15), (0, .24, -.07), (0, .36, .02)], [.115, .112, .098], blend=.05, relief=fur(.003, .03, seed))
    s.limb((0, .36, .03), (0, .455, .06), .075, .058, blend=.05)
    for x in (1, -1):
        s.path([(x * .065, .30, .06), (x * .068, .16, .085), (x * .066, .035, .085)], [.046, .030, .024], blend=.03)
        s.limb((x * .066, .024, .09), (x * .068, .020, .125), .025, .021, blend=.012)
        s.path([(x * .085, .12, -.14), (x * .125, .10, -.02), (x * .110, .035, -.09)], [.085, .056, .030], blend=.03)
        s.limb((x * .112, .024, -.07), (x * .120, .020, .035), .026, .022, blend=.015)
    s.path([(0, .07, -.24), (.07, .035, -.33), (.19, .025, -.33), (.25, .024, -.26)], [.032, .026, .022, .010], blend=.02, relief=fur(.004, .02))
    body.clay(s)
    h = Sculpt(cell=.0085, tris=2100, blend=.03, soft=.003).under(m).paint(coat)
    h.limb((0, .44, .055), (0, .50, .075), .062, .058).ball((0, .520, .085), (.064, .058, .068))
    h.limb((0, .505, .13), (0, .492, .205), .039, .028, blend=.03)
    for x in (1, -1):
        h.path([(x * .040, .562, .065), (x * .060, .610, .060), (x * .078, .598, .085)], [.026, .020, .009], blend=.012)
        h.paint(EYE, .1).ball((x * .029, .534, .141), (.0085, .0085, .006), blend=.002).paint(coat)
    h.paint('#1c1614', .35).ball((0, .503, .231), (.015, .012, .011), blend=.004)
    h.paint('#3b2a20').path([(.028, .478, .16), (0, .474, .215), (-.028, .478, .16)], .0026, blend=.002)
    head.clay(h)


def heron(body, m, head, bend=0.0):
    """A grey heron, 95 cm. bend 0 stands tall, 1 leans forward and down."""
    s = Sculpt(cell=.0095, tris=2300, blend=.03, soft=.003).under(m)
    grey = lambda p: srgb('#8b949d') + (srgb('#b9bec2') - srgb('#8b949d')) * np.clip((.50 - p[:, 1]) / .10, 0, 1)[:, None]
    s.paint(grey).ball((0, .52, -.04), (.085, .095, .185), relief=feathers(.0024, .034))
    for x in (1, -1):
        s.paint('#77818b').limb((x * .066, .545, .05), (x * .020, .47, -.25), .042, .012, blend=.012, relief=feathers(.002, .03))
        s.paint('#262a30').path([(x * .080, .56, .09), (x * .074, .505, .085)], [.018, .012], blend=.004)
        s.paint('#8d7a4c', .6).path([(x * .035, .45, -.02), (x * .036, .245, -.045), (x * .036, .012, -.01)], [.014, .0095, .0072], blend=.02)
        for a in (-.5, 0, .5):
            s.path([(x * .036, .008, -.01), (x * .036 + math.sin(a) * .075, .006, -.01 + math.cos(a) * .075)], [.0055, .0035], blend=.002)
        s.path([(x * .036, .008, -.01), (x * .036, .006, -.055)], [.005, .003], blend=.002)
    s.paint('#e8e6df').path([(0, .50, .10), (0, .42, .13)], [.026, .006], blend=.012)
    body.clay(s)
    h = Sculpt(cell=.0066, tris=2400, blend=.016, soft=.002).under(m)
    up = lambda a, b: V(*a) * (1 - bend) + V(*b) * bend
    line = [up((0, .56, .10), (0, .56, .11)), up((0, .63, .17), (0, .60, .20)), up((0, .72, .13), (0, .60, .29)), up((0, .81, .10), (0, .56, .36)), up((0, .885, .13), (0, .50, .40))]

    def pale(p):     # black streaks down the front of the neck
        k = ((np.abs(p[:, 0]) < .009) & (np.sin(p[:, 1] * 260) > -.1) & (p[:, 1] < .84))[:, None]
        return srgb('#dcdad2') * (1 - .75 * k)
    h.paint(pale).path(line, [.044, .030, .023, .021, .021])
    tip = up((0, .895, .15), (0, .488, .418))
    d = up((0, -.03, 1), (0, -.70, .72))
    d = d / np.linalg.norm(d)
    n = V(0, d[2], -d[1])
    h.paint('#eceae3').limb(tip, tip + d * .045, .027, .019)
    h.paint('#e0b04a', .45).path([tip + d * .05, tip + d * .12, tip + d * .195], [.0125, .0080, .0016], blend=.006)
    for x in (1, -1):
        side = V(x, 0, 0)
        h.paint('#1d2026').path([tip + side * .020 + n * .012 + d * .02, tip + side * .018 + n * .014 - d * .03, tip + side * .004 + n * .004 - d * .13], [.0075, .0080, .0022], blend=.004)
        h.paint('#f0c93a', .2).ball(tuple(tip + side * .0215 + d * .030 + n * .003), .0066, blend=.001).paint(EYE, .1).ball(tuple(tip + side * .0258 + d * .031 + n * .003), .0036, blend=.0005)
    head.clay(h)
    return tip + d * .17


def fish(part, m, seed=0.0):
    """About 26 cm, lying on its side."""
    c = lambda p: srgb('#8f9a94') + (srgb('#e2ddc8') - srgb('#8f9a94')) * np.clip(.5 + p[:, 0] / .03, 0, 1)[:, None]
    s = Sculpt(cell=.0062, tris=560, blend=.010, soft=.002).under(m).paint(c, .28)
    s.ball((0, .016, .02), (.034, .016, .095)).limb((0, .014, -.05), (0, .012, -.10), .018, .008)
    s.path([(-.030, .010, -.135), (0, .012, -.10), (.030, .010, -.135)], [.004, .008, .004])
    s.paint('#6d7a78', .4).ball((-.034, .014, .015), (.012, .004, .030), blend=.004)
    s.paint('#e9d9a0', .2).ball((-.008, .0295, .088), (.0065, .003, .0065), blend=.001).paint(EYE, .1).ball((-.008, .0320, .088), (.0035, .002, .0035), blend=.0005)
    part.clay(s)


def jerboa(body, m, head):
    """The front half, as it looks out of a hole or a shoe: big eyes, very long ears."""
    c = lambda p: srgb('#c9a272') + (srgb('#f3ebdc') - srgb('#c9a272')) * np.clip((p[:, 2] - .022) / .016, 0, 1)[:, None] * (p[:, 1] < .070)[:, None]
    s = Sculpt(cell=.0048, tris=1100, blend=.014, soft=.002).under(m).paint(c)
    s.ball((0, .035, 0), (.031, .042, .032), relief=fur(.0012, .010))
    for x in (1, -1):
        s.limb((x * .014, .045, .028), (x * .010, .036, .044), .0056, .0046, blend=.005)
    body.clay(s)
    h = Sculpt(cell=.0040, tris=2200, blend=.010, soft=.0015).under(m).paint(c)
    h.ball((0, .088, .010), (.026, .023, .027)).limb((0, .083, .028), (0, .079, .045), .015, .0085)
    h.paint('#b88a7a', .5).ball((0, .080, .053), (.0048, .0038, .0036), blend=.002)
    for x in (1, -1):
        h.paint(EYE, .06).ball((x * .0205, .094, .025), (.0072, .0088, .0088), blend=.001)
        h.paint('#c59c6c').path([(x * .013, .106, .002), (x * .022, .138, -.002), (x * .028, .172, -.004)], [.0085, .0125, .0050], blend=.006)
        h.paint('#e6b9a2').path([(x * .0145, .115, .008), (x * .0225, .140, .008), (x * .0275, .164, .002)], [.0035, .0070, .0025], blend=.002)
    head.clay(h)
    for sg in (1, -1):
        for k in (-1, 0, 1):
            head.tube([V(sg * .009, .079, .046), V(sg * .040, .080 + k * .009, .050), V(sg * .066, .076 + k * .017, .046)], [.0006, .0005, .0002], '#f4eee0', segs=3, m=m)


def souslik(body, m, head, fat=1.0):
    """A ground squirrel standing bolt upright, 26 cm."""
    c = lambda p: (srgb('#b08a55') + (srgb('#ead9b4') - srgb('#b08a55')) * np.clip((p[:, 2] - .012) / .018, 0, 1)[:, None]) * (1 - .10 * (np.sin(p[:, 0] * 420) * np.sin(p[:, 1] * 400) > .4))[:, None]
    s = Sculpt(cell=.0062, tris=1500, blend=.022, soft=.002).under(m).paint(c)
    s.path([(0, .045, -.004), (0, .11, 0), (0, .175, .006)], [.044 * fat, .043 * fat, .030], relief=fur(.0014, .012))
    for x in (1, -1):
        s.path([(x * .030, .030, .005), (x * .033, .012, .030), (x * .032, .008, .052)], [.022, .013, .009], blend=.012)
        s.path([(x * .030, .150, .018), (x * .026, .118, .042), (x * .010, .122, .052)], [.0125, .0088, .0070], blend=.007)
    s.path([(0, .022, -.040), (0, .014, -.085), (.01, .016, -.115)], [.014, .013, .006], blend=.012)
    body.clay(s)
    h = Sculpt(cell=.0050, tris=1200, blend=.014, soft=.0018).under(m).paint(c)
    h.limb((0, .180, .006), (0, .205, .010), .028, .025).ball((0, .222, .014), (.027, .025, .030)).limb((0, .218, .034), (0, .214, .050), .017, .010)
    h.paint('#4a3528', .5).ball((0, .216, .060), (.0055, .0042, .004), blend=.002)
    for x in (1, -1):
        h.paint('#efe0bf').ball((x * .0225, .228, .025), (.006, .0085, .0085), blend=.003).paint(EYE, .08).ball((x * .0245, .2285, .027), (.0052, .0060, .0062), blend=.0008)
        h.paint('#9a7447').ball((x * .023, .240, .000), (.006, .006, .005), blend=.004)
    head.clay(h)


def lizard(part, m):
    c = lambda p: srgb('#a88b5c') * (1 - .35 * (np.sin(p[:, 2] * 150 + 2 * np.sin(p[:, 0] * 90)) > .3))[:, None]
    s = Sculpt(cell=.0055, tris=1300, blend=.012, soft=.002).under(m).paint(c, .8)
    s.path([(0, .024, .07), (0, .026, 0), (0, .020, -.06), (.03, .010, -.14), (.09, .007, -.20), (.15, .005, -.21)], [.020, .028, .020, .011, .006, .002])
    s.limb((0, .030, .085), (0, .034, .125), .019, .012)
    for x in (1, -1):
        s.path([(x * .018, .020, .055), (x * .052, .022, .070), (x * .058, .005, .092)], [.009, .008, .006], blend=.006)
        s.path([(x * .016, .018, -.045), (x * .056, .020, -.035), (x * .060, .005, -.070)], [.011, .009, .006], blend=.006)
    eyes(s, .0145, .041, .108, .0042)
    part.clay(s)


def owl(body, m, head):
    """A little owl, 23 cm, all eyebrows."""
    def spotted(p):
        k = np.clip(np.sin(p[:, 0] * 210 + np.sin(p[:, 1] * 80)) * np.sin(p[:, 1] * 190) * 3 - .9, 0, 1)[:, None]
        base = srgb('#7a5c40') + (srgb('#e6dac2') - srgb('#7a5c40')) * np.clip((p[:, 2] - .020) / .02, 0, 1)[:, None] * .75
        return base + (srgb('#efe6d3') - base) * k * .8
    s = Sculpt(cell=.0060, tris=1700, blend=.02, soft=.002).under(m).paint(spotted)
    s.ball((0, .088, 0), (.053, .072, .048), relief=feathers(.0012, .014))
    for x in (1, -1):
        s.limb((x * .046, .105, -.002), (x * .022, .040, -.050), .024, .008, blend=.008)
        s.paint('#e3d8c2').limb((x * .022, .030, .014), (x * .023, .012, .018), .014, .009, blend=.008)
        for a in (-.4, .4):
            s.paint('#5d5144', .5).path([(x * .023, .006, .018), (x * .023 + math.sin(a) * .024, .004, .018 + math.cos(a) * .024)], [.0045, .003], blend=.002)
        s.paint(spotted)
    s.path([(0, .04, -.045), (0, .012, -.075)], [.020, .017], blend=.012)
    body.clay(s)
    h = Sculpt(cell=.0046, tris=2300, blend=.012, soft=.0014).under(m).paint(spotted)
    h.ball((0, .172, .004), (.050, .037, .043))
    for x in (1, -1):
        h.paint('#d9ccb4').ball((x * .0205, .168, .035), (.0215, .0205, .011), blend=.005)
        h.paint('#f2d23c', .12).ball((x * .0205, .171, .0435), (.0120, .0120, .0066), blend=.001)
        h.paint(EYE, .05).ball((x * .0200, .171, .0482), (.0066, .0066, .0040), blend=.0006)
        h.paint('#f3ecdc').path([(x * .004, .178, .044), (x * .020, .1885, .042), (x * .038, .186, .030)], [.0042, .0050, .0030], blend=.002)
    h.paint('#c9b36a', .35).path([(0, .166, .048), (0, .155, .053)], [.0062, .0022], blend=.002)
    head.clay(h)


def pouncing_kitten(body, m, head, paw, coat):
    """Low in front, high behind, one paw out. paw is its own part."""
    s = Sculpt(cell=.0060, tris=2600, blend=.026, soft=.003).under(m).paint(coat)
    s.path([(0, .125, -.105), (0, .105, -.02), (0, .070, .065)], [.054, .050, .043], relief=fur(.002, .012))
    for x in (1, -1):
        s.path([(x * .036, .105, -.11), (x * .044, .060, -.085), (x * .040, .020, -.125)], [.034, .020, .012], blend=.014)
        s.limb((x * .040, .012, -.120), (x * .041, .010, -.092), .012, .010, blend=.006)
    s.path([(-.036, .055, .070), (-.042, .020, .105), (-.040, .012, .150)], [.020, .014, .012], blend=.012)
    s.path([(0, .145, -.150), (.012, .205, -.185), (.022, .262, -.170), (.010, .300, -.145)], [.014, .013, .012, .008], blend=.012)
    body.clay(s)
    f = Sculpt(cell=.0055, tris=520, blend=.012, soft=.002).under(m).paint(coat)
    f.path([(.036, .055, .070), (.046, .034, .125), (.044, .022, .185)], [.020, .014, .012]).ball((.044, .020, .196), (.014, .010, .015))
    paw.clay(f)
    h = Sculpt(cell=.0048, tris=2200, blend=.018, soft=.002)
    h.under(m).paint(coat).limb((0, .078, .070), (0, .088, .110), .036, .034)
    cat_head(h, m @ frame((0, .100, .130), pitch=-.32, scale=.92), coat, shut=False)
    head.clay(h)

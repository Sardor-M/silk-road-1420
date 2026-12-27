"""The finds of the caravan inn, at night. See samarkand.py for how scenes are put together."""
from common import *  # noqa: F403


def ring():
    man = Part('man', (0, 0, -.2))
    m = frame(yaw=.55)
    low = dict(hip=(0, .44, -.30), chest=(0, .47, .10), head=(0, .50, .40), knees=[(.12, .10, -.20), (-.12, .10, -.20)], feet=[(.12, .06, -.56), (-.12, .06, -.56)], toes=[(0, -.2, -1), (0, -.2, -1)], grip=(.1, .1))
    person(man, m, low, [(.20, .085, .34), (-.21, .085, .42)], [(.27, .27, .16), (-.27, .27, .20)], coat='#b5703a', trim='#f0dba0', under='#efe6d2', sash='#2f5f73', trousers='#d9ccb0', hat='turban', hat_color='#efe8d8', beard=GREY, skin=2, look=(.10, -.62), tris=(3400, 2900), seed=21)
    s = Part()
    for x, z, yaw in ((.55, -.55, .5), (.70, -.48, .9)):      # slippers off, to feel the ground
        k = Sculpt(cell=.010, tris=420, blend=.03, soft=.003).under(frame((x, .004, z), yaw=yaw)).paint('#7b3a22', .62)
        k.limb((0, .042, -.085), (0, .030, .110), .042, .028).cut_ball((0, .10, -.05), (.032, .072, .066), .008)
        s.clay(k)
    return [s, man]


def spots():
    b, h, p = Part('kitten', (0, 0, -.1)), Part('kitten-head', (0, 0, 0)), Part('kitten-paw', (0, 0, 0))
    m = frame(yaw=.75, scale=1.55)
    h.pivot, p.pivot = tuple(at(m, 0, .085, .09)), tuple(at(m, .036, .055, .070))
    wild.pouncing_kitten(b, m, h, p, lambda q: srgb('#d08a48') + (srgb('#f3e4cc') - srgb('#d08a48')) * ((np.sin(q[:, 2] * 46 + 2 * wobble(q, .07)) > .55) | (q[:, 1] < .035))[:, None])
    return [b, h, p]


def snore():
    """Three on one long mat: two asleep on their backs, and the one who paid extra."""
    s, l, r, man = Part(), Part('left', (-.78, .10, .30)), Part('right', (.78, .10, .30)), Part('man', (0, .1, -.1))
    s.sheet(lambda u, v: ((u - .5) * 2.75, .012 + .004 * math.sin(u * 21 + v * 5), -.62 + v * 1.75), 30, 8, picture='carpetRed', rough=.96, thick=.014)
    quilts = (('#2f5f73', 'ikatBlue'), ('#8c2f27', 'ikatRed'))
    for part, x, (a, quilt), beard, hat, seed in ((l, -.78, quilts[0], HAIR, '#d9ceb2', 3), (r, .78, quilts[1], GREY, '#e9e2d0', 8)):
        m = lying(x, -.30, 0, .86, .185)
        flat = dict(STAND, head=(0, 1.55, .035), feet=[(.13, .10, -.03), (-.13, .10, -.03)])
        person(s, m, flat, [(.20, 1.02, .14), (-.20, 1.02, .14)], [(.27, 1.14, .02), (-.27, 1.14, .02)], coat='#d8ccb0', sash=a, hat='turban', hat_color=hat, beard=beard, skin=seed % 4, look=(.12 if x < 0 else -.12, .10), shut=True, skirt=.17, tris=(1500, 2500), seed=seed)
        s.clay(Sculpt(cell=.005, tris=260, blend=.004).under(m @ frame((0, 1.55, .035), yaw=.12 if x < 0 else -.12, pitch=.10)).paint('#3a1512', .6).ball((0, -.054, .093), (.015, .013, .010)))      # mouth wide open
        q = Sculpt(cell=.018, tris=1700, blend=.10).dress(quilt, laid_over(x, .10, .55, .98, 1.30))
        q.ball((x, .20, .28), (.27, .22, .34), relief=lambda p: .008 * wobble(p, .09)).ball((x, .15, .68), (.27, .19, .46), relief=lambda p: .010 * wobble(p, .10)).ball((x + .06, .20, 1.02), (.075, .12, .085)).ball((x - .07, .19, 1.02), (.075, .12, .085))
        part.clay(q)
        s.clay(Sculpt(cell=.014, tris=420).paint('#d9ceb2').ball((x, .055, -.34), (.21, .060, .13), relief=lambda p: .007 * wobble(p, .07)))
    wake = dict(hip=(0, .16, -.12), chest=(0, .50, -.10), head=(0, .785, -.05), knees=[(.10, .20, .30), (-.10, .20, .30)], feet=[(.09, .10, .72), (-.09, .10, .72)], toes=[(0, 1, .2), (0, 1, .2)], grip=(.35, .35))
    person(man, frame(), wake, [(.112, .795, -.03), (-.112, .795, -.03)], [(.33, .70, -.04), (-.33, .70, -.04)], coat='#e6dcc4', trim='#c9b88e', sash='#8a7a4a', hat='cap', hat_color='#b04a2c', beard=HAIR, skin=1, look=(0, .02), tris=(2300, 3000), seed=17)
    eyes = Sculpt(cell=.0036, tris=420, blend=.001).under(frame((0, .785, -.05), pitch=.02))
    for x in (1, -1):      # wide awake
        eyes.paint('#efe7da', .3).ball((x * .031, .0115, .0800), (.0150, .0125, .0110)).paint('#1c120c', .2).ball((x * .031, .0110, .0880), (.0058, .0062, .0046))
    man.clay(eyes)
    k = Sculpt(cell=.018, tris=1200, blend=.09).dress('stripes', laid_over(0, .06, .36, .98, 1.10))
    k.ball((0, .13, .34), (.26, .145, .46), relief=lambda p: .010 * wobble(p, .10)).ball((.09, .17, .74), (.08, .12, .10)).ball((-.09, .17, .74), (.08, .12, .10))
    s.clay(k)
    return [s, l, r, man]


def watch():
    s, man, o, oh = Part(), Part('man', (0, .1, -.1)), Part('man-owl', (0, 0, 0)), Part('man-owl-head', (0, 0, 0))
    m = frame(yaw=.10)
    nod = dict(CROSS, chest=(0, .46, .0), head=(.02, .72, .085), grip=(.75, .75))
    person(man, m, nod, [(.17, .33, .25), (.10, .20, .28)], [(.30, .30, .05), (-.27, .29, .05)], coat='#7c3b2c', trim='#d6b25e', under='#e6dcc4', sash='#c9a24c', trousers='#3d4a58', hat='turban', hat_color='#cfc09a', beard=HAIR, skin=3, look=(.06, -.42), shut=True, tris=(3500, 2800), seed=19)
    a, b = at(m, .235, .02, .33), at(m, .08, 1.78, .16)
    man.tube([a, b], .013, WOOD, .8, 8)
    man.clay(Sculpt(cell=.008, tris=420, blend=.012).under(frame(b, roll=-.08)).paint(IRON, .24).cone((0, .0, 0), (0, .20, 0), .030, .003, depth=.35).limb((0, -.06, 0), (0, .01, 0), .017, .016))
    h = at(m, .02, .72, .085) + V(.012, .128, .035)
    k = frame(h, yaw=.18, scale=1.25)
    o.pivot, oh.pivot = tuple(h), tuple(at(k, 0, .145, .002))
    wild.owl(o, k, oh)
    return [s.sheet(lambda u, v: ((u - .5) * 1.05, .012, (v - .5) * .95), 6, 6, picture='carpetBlue', rough=.96, thick=.014), man, o, oh]


SCENES = dict(ring=ring, spots=spots, snore=snore, watch=watch)

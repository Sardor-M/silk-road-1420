"""The finds of the gorge, at dawn. See samarkand.py for how scenes are put together."""
from common import *  # noqa: F403

ROCK = '#8f8678'
cliff = lambda p: srgb(ROCK) * (1 + .20 * wobble(p, .17) + .12 * wobble(p, .045, 3) + .08 * np.sin(p[:, 1] * 34 + 3 * wobble(p, .3)))[:, None]


def echo():
    s, boy, g, gh = Part(), Part('boy', (-.15, .2, 0)), Part('kid', (.75, 0, -.05)), Part('kid-head', (0, 0, 0))
    k = Sculpt(cell=.024, tris=1100, blend=.06).paint(cliff, .95).box((-.15, .06, 0), (.46, .16, .36), frame(yaw=.3), round=.08, relief=lambda p: .022 * wobble(p, .22))
    s.clay(k)
    m = frame((-.15, .205, 0), yaw=-1.80, scale=.80)
    shout = dict(STAND, chest=(0, 1.265, -.035), head=(0, 1.545, -.03), knees=[(.10, .50, .07), (-.10, .50, .0)], feet=[(.13, .06, .09), (-.12, .06, -.10)], grip=(.25, .25))
    person(boy, m, shout, [(.075, 1.505, .115), (-.075, 1.505, .115)], [(.33, 1.37, .10), (-.33, 1.37, .10)], coat='#b57d28', trim='#8c2f22', under='#efe3c8', sash='#2f6f8c', hat='felt', hat_color='#e4dac2', hat_band='#3a2a20', skin=0, look=(0, .24), skirt=.23, tris=(3200, 2700), seed=41, slim=.86)
    boy.clay(Sculpt(cell=.005, tris=260, blend=.004).under(m @ frame((0, 1.545, -.03), pitch=.24)).paint('#4a1a16', .6).ball((0, -.053, .090), (.019, .021, .010)))
    n = frame((.78, 0, .06), yaw=.50, scale=.60)
    gh.pivot = tuple(at(n, 0, .80, .37))
    zoo.goat(g, n, gh, '#efe7d8', '#8a5a34')
    g.pivot = tuple(at(n, 0, 0, 0))
    return [s, boy, g, gh]


def ledge():
    """A goat 1.99 m up, and a man who has brought grass. The rock under it is made in src/places/pass/outcrop.js."""
    g, h, man = Part('goat', (.45, 2.0, -.25)), Part('goat-head', (0, 0, 0)), Part('man', (-.95, 0, .30))
    m = frame((.45, 1.985, -.27), yaw=.85, scale=.80)
    h.pivot = tuple(at(m, 0, .80, .37))
    zoo.goat(g, m, h, '#cbbda6', '#5a4030')
    n = frame((-.98, 0, .34), yaw=1.75)
    pose = dict(STAND, chest=(0, 1.265, .02), head=(0, 1.54, .02), grip=(.85, .5))
    person(man, n, pose, [(.10, 1.72, .42), (-.225, 1.00, .02)], [(.25, 1.46, .22), (-.38, 1.17, -.06)], coat='#7a5a36', trim='#cfa95a', sash='#3a5f58', hat='turban', hat_color='#d9ccb0', beard=GREY, skin=3, look=(.10, .44), tris=(3200, 2600), seed=43)
    c = at(n, .10, 1.76, .45)
    rng = np.random.default_rng(6)
    grass = []
    for _ in range(46):
        d = V(rng.normal() * .30, 1, rng.normal() * .30)
        q = c + V(rng.uniform(-.02, .02), -.10, rng.uniform(-.02, .02))
        grass.append((q, q + d * rng.uniform(.20, .34), V(.0035, 0, .0025), rng.uniform(.7, 1.3)))
    blades(man, grass, '#7d9a45')
    return [g, h, man]


def stone():
    man = Part('man', (0, 0, 0))
    m = frame(yaw=1.15)
    heave = dict(hip=(0, .82, -.10), chest=(0, 1.13, -.20), head=(0, 1.40, -.17), knees=[(.20, .46, .16), (-.20, .46, .16)], feet=[(.21, .06, .02), (-.21, .06, .02)], grip=(.35, .35))
    person(man, m, heave, [(.33, .80, .27), (-.33, .80, .27)], [(.37, .98, .02), (-.37, .98, .02)], coat='#4c5f86', trim='#dcbf7c', sash='#a33d2a', hat='turban', hat_color='#efe6d2', beard=HAIR, skin=1, look=(0, .20), skirt=.27, tris=(3600, 2900), seed=45)
    k = Sculpt(cell=.024, tris=1500, blend=.06, soft=.01).paint(cliff, .95)
    k.under(m).ball((0, .98, .22), (.34, .27, .27), relief=lambda p: .035 * wobble(p, .30, 4) + .014 * wobble(p, .08))
    man.clay(k)
    s = Part()
    for i, (x, z, r) in enumerate([(.85, .42, .11), (1.02, .16, .08), (-.52, .50, .09)]):      # the size other people choose
        s.clay(Sculpt(cell=.014, tris=260).paint(cliff, .95).ball((x, r * .5, z), (r, r * .7, r * .85), relief=lambda p: .010 * wobble(p, .09, i)))
    return [s, man]


def lookout():
    father, girl, arm = Part('father', (0, 0, 0)), Part('father-girl', (0, 1.45, -.08)), Part('father-girl-arm', (0, 0, 0))
    m = frame(yaw=2.85)
    pose = dict(STAND, head=(0, 1.55, .05), feet=[(.13, .06, .03), (-.13, .06, .03)], grip=(.8, .8))
    person(father, m, pose, [(.155, 1.26, .20), (-.155, 1.26, .20)], [(.31, 1.08, .10), (-.31, 1.08, .10)], coat='#2f5f55', trim='#dcbf7c', under='#efe3c8', sash='#a8502c', hat='turban', hat_color='#e9e0cb', beard=HAIR, skin=1, look=(0, .05), tris=(3300, 2600), seed=47)
    n = m @ frame((0, 1.150, -.075), yaw=.25, scale=.66)
    ride = dict(hip=(0, .50, -.06), chest=(0, .80, -.02), head=(0, 1.075, .02), knees=[(.225, .47, .24), (-.225, .47, .24)], feet=[(.225, .15, .33), (-.225, .15, .33)], toes=[(0, -.2, 1), (0, -.2, 1)], grip=(.05, .05))
    person(girl, n, ride, [(.3, .9, .4), (-.075, 1.135, .155)], [(.3, .7, .2), (-.29, .97, .10)], coat='#c4623a', trim='#f0d58a', under='#efe3c8', sash='#2f6470', trousers='#5e3a6a', boots='#8a4a2c', hat='cap', hat_color='#8c2f4a', skin=0, look=(0, .03), tris=(2600, 2400), seed=49, slim=.80, arms=(False, True))
    hair = Sculpt(cell=.007, tris=800, blend=.004).under(n @ frame((0, 1.075, .02))).paint(HAIR, .7)
    for x in (1, -1):
        hair.path([(x * .070, .02, -.02), (x * .092, -.08, -.01), (x * .096, -.18, .0), (x * .092, -.28, .01)], [.020, .019, .016, .010], relief=lambda p: .004 * np.sin(p[:, 1] * 260))
        hair.paint('#c22f2a').ball((x * .092, -.265, .010), (.016, .010, .016), blend=.002).paint(HAIR, .7)
    girl.clay(hair)
    # the arm that points: out past her head, so that it shows from behind
    way, bend = V(.62, .30, .72) / np.linalg.norm(V(.62, .30, .72)), V(.255, .945, .13)
    on = lambda d: tuple(bend + way * d)
    arm.clay(Sculpt(cell=.009, tris=800, blend=.03).under(n).paint('#c4623a').limb((.13, .885, .0), tuple(bend), .056, .050).limb(tuple(bend), on(.215), .048, .050))
    f = Sculpt(cell=.0052, tris=700, blend=.010).under(n).paint('#b98560', .62).limb(on(.20), on(.285), .022, .025).path([on(.305), on(.352), on(.392)], [.0105, .0095, .0078], blend=.004).ball(tuple(bend + way * .313 + V(.010, -.017, -.006)), (.018, .020, .020))
    arm.clay(f)
    arm.pivot = tuple(at(n, .13, .885, .0))
    girl.pivot = tuple(at(n, 0, .50, -.06))
    return [father, girl, arm]


SCENES = dict(echo=echo, ledge=ledge, stone=stone, lookout=lookout)

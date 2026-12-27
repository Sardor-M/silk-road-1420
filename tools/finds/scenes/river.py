"""The finds of the Syr Darya, at sunrise. See samarkand.py for how scenes are put together."""
from common import *  # noqa: F403


def wet(color, line, over=-1.0):
    """Cloth that is dark and soaked below a line. over: leave alone what is lower (the chest is painted in its own frame, around 0)."""
    c = srgb(color)
    return lambda p: c * (1 - .52 * np.clip((line + .05 * np.sin(p[:, 0] * 23 + p[:, 2] * 17) - p[:, 1]) / .10, 0, 1) * (p[:, 1] > over))[:, None]


def boots():
    """Stands on the bed of the shallows, the water at about 35 cm."""
    man = Part('man', (0, 0, 0))
    pose = dict(STAND, chest=(0, 1.265, .0), head=(0, 1.545, .02), knees=[(.11, .50, .08), (-.10, .50, .0)], feet=[(.12, .06, .10), (-.11, .06, -.08)], grip=(.9, .9))
    person(man, frame(), pose, [(.17, 1.86, .06), (-.17, 1.86, .06)], [(.35, 1.62, .02), (-.35, 1.62, .02)], coat=wet('#a8842f', .66, .27), trim='#6d3a28', under='#efe3c8', sash='#3d6a74', trousers=wet('#d8cbae', .60), boots='#a97250', hat='turban', hat_color='#e3d9c2', beard=HAIR, skin=1, look=(.0, .16), skirt=.25, tris=(3400, 2900), seed=31)
    boot(man, frame((.13, 1.86, .10), yaw=.55), '#8c2f22', tris=900)
    boot(man, frame((-.13, 1.86, .10), yaw=-.45), '#8c2f22', tris=900)
    return [man]


def basket(p, m, r, h):
    weave = lambda q: srgb('#a07c46') * (1 - .34 * (np.sin(q[:, 1] * 230) * np.sin(np.arctan2(q[:, 0] - m[0, 3], q[:, 2] - m[2, 3]) * 20) > 0))[:, None]
    p.turned([(r * .72, 0), (r * .93, h * .5), (r, h * .95), (r, h * .95), (r * 1.03, h), (r * .97, h * 1.02), (r * .93, h * .95), (r * .93, h * .95), (r * .70, .015), (.0001, .012)], weave, .9, 24, m)


def heron():
    s, b, h = Part(), Part('heron', (0, 0, 0)), Part('heron-head', (0, 0, 0))
    stone = Sculpt(cell=.024, tris=800, blend=.05).paint(lambda p: srgb('#857a68') * (1 + .2 * wobble(p, .1))[:, None], .9).box((.62, .17, -.08), (.32, .19, .27), round=.09, relief=lambda p: .02 * wobble(p, .2))
    s.clay(stone)
    m = frame((.62, -.09, -.05), yaw=1.05)
    pose = dict(SIT, chest=(0, .835, .03), head=(0, 1.11, .10), knees=[(.15, .50, .36), (-.15, .50, .36)], feet=[(.14, .15, .42), (-.14, .15, .40)], grip=(.9, .9))
    person(s, m, pose, [(.05, .73, .42), (-.05, .67, .33)], [(.27, .69, .17), (-.27, .66, .12)], coat='#6b7a52', trim='#c9a75c', sash='#8a3a2a', trousers='#c8b996', boots='#6a4a32', hat='felt', hat_color='#d9cba8', beard=GREY, skin=2, look=(.05, -.10), tris=(3200, 2700), seed=33)
    a, tip = at(m, -.06, .60, .22), at(m, .10, 1.46, 2.05)
    s.tube([a, a + (tip - a) * .35 + V(0, .03, 0), a + (tip - a) * .7 + V(0, .03, 0), tip], [.012, .010, .007, .004], '#a98a4c', .7, 6)
    s.tube([tip, tip + V(.02, -.5, .02), tip + V(.03, -1.44, .03)], .0014, '#e6dfcc', .8, 3)
    k = frame((-.10, .0, .12), yaw=.3)
    basket(s, k, .19, .24)
    for i, (x, z, yaw, tilt) in enumerate([(-.02, .02, .4, .5), (.05, -.03, 2.0, .7)]):      # what is left
        wild.fish(s, k @ frame((x, .16, z), yaw=yaw, pitch=tilt), i)
    m = frame((-.78, 0, .10), yaw=.95, scale=1.05)
    b.pivot, h.pivot = tuple(at(m, 0, 0, 0)), tuple(at(m, 0, .56, .10))
    beak = wild.heron(b, m, h)
    wild.fish(h, frame(at(m, *beak), yaw=.95 + math.pi / 2, roll=.5, scale=.95) @ frame((0, -.012, 0)), 5)
    return [s, b, h]


def captain():
    """The boat floats: y = 0 is the water. Its rope runs to a stake on the bank, behind."""
    s, b, d, h = Part(), Part('boat', (0, 0, 0)), Part('boat-dog', (0, .1, .40)), Part('boat-dog-head', (0, 0, 0))
    L, W = 1.55, .46
    wide = lambda u: W * max(0, 1 - abs(2 * u - 1) ** 2.6) ** .75
    rise = lambda u: .27 + .20 * abs(2 * u - 1) ** 2.4
    plank = lambda p: srgb('#8a6844') * (1 + .16 * np.sin(p[:, 1] * 62) + .14 * wobble(p * V(1, 1, .15), .05))[:, None]

    def hull(u, v):
        a = (v - .5) * 2
        side = math.copysign(abs(a) ** .55, a) * wide(u)
        low = -.10 + .16 * abs(2 * u - 1) ** 3
        return (side, low + (rise(u) - low) * abs(a) ** 2.6, (u - .5) * 2 * L)
    b.sheet(hull, 26, 14, plank, .85, thick=.030)
    for sg in (1, -1):
        b.tube([(sg * (wide(u) + .006), rise(u) + .004, (u - .5) * 2 * L) for u in np.linspace(0, 1, 23)], .021, '#6d4e31', .85, 6)
    for u in (0, 1):      # stem and stern post
        z = (u - .5) * 2 * L
        b.tube([(0, .02, z * .995), (0, .25, z * 1.004), (0, .55, z * 1.012)], [.030, .032, .026], '#6d4e31', .85, 8)
    for z, w in ((-.72, .36), (.02, .43)):
        b.box((0, .19, z), (w * 2 - .03, .032, .20), '#94724a', .85, .006)
    b.sheet(lambda u, v: ((v - .5) * 2 * .84 * wide(u), .035, (u - .5) * 1.9 * L), 24, 8, lambda p: srgb('#7d5f3e') * (1 - .35 * (np.abs(np.sin(p[:, 0] * 26)) < .16))[:, None], .9, thick=.012)      # the floor boards, above the water
    b.tube([(.10, .30, -1.15), (-.28, .33, -.10), (-.40, .34, .62)], .017, '#a98a5c', .8, 7)
    b.box((0, 0, 0), (.13, .016, .40), '#a98a5c', .8, .006, frame((-.42, .345, .80), yaw=-.16, pitch=.02))
    m = frame((.02, .02, .46), yaw=1.45, scale=1.02)
    d.pivot, h.pivot = tuple(at(m, 0, 0, 0)), tuple(at(m, 0, .46, .06))
    wild.sitting_dog(d, m, h, lambda p: srgb('#b08050') + (srgb('#efe4cc') - srgb('#b08050')) * ((p[:, 1] < .30) & (p[:, 2] > .50) | (p[:, 1] < .10))[:, None], 3)
    k = Sculpt(cell=.008, tris=420, blend=.01).under(m).paint('#b0322a').ring((0, .475, .062), .066, .013, frame(pitch=.25)).ball((0, .425, .125), (.030, .040, .014))      # a red neckcloth, as captains have
    d.clay(k)
    stake = V(-.55, 0, -2.35)
    s.tube([stake + V(0, -.45, 0), stake + V(.01, .25, 0), stake + V(.03, .62, .02)], [.045, .042, .038], '#6d543a', .92, 8)
    end = V(0, rise(0) + .01, -L + .03)
    s.tube([end + (stake + V(.02, .45, 0) - end) * t + V(0, -.16 * math.sin(math.pi * t), 0) for t in np.linspace(0, 1, 12)], .011, '#cdb78a', .95, 6)
    for y in (.41, .435, .46):
        s.tube([stake + V(.02 + math.sin(t) * .050, y, math.cos(t) * .050) for t in np.linspace(0, 6.283, 13)], .011, '#cdb78a', .95, 5)
    return [s, b, d, h]


def skin():
    boy, bag, cheeks = Part('boy', (0, .05, -.1)), Part('skin', (0, 0, 0)), Part('boy-cheeks', (0, 0, 0))
    m = frame((0, 0, -.12), yaw=.62, scale=.86)
    pose = dict(CROSS, chest=(0, .46, -.02), head=(0, .725, .04), grip=(.6, .6))
    person(boy, m, pose, [(.13, .60, .30), (-.13, .60, .30)], [(.30, .42, .12), (-.30, .42, .12)], coat='#9a3f2c', trim='#e2c37a', under='#efe3c8', sash='#2f5a60', trousers='#cdbf9f', boots='#a97250', hat='cap', hat_color='#27506a', skin=0, look=(0, -.05), tris=(3000, 2500), seed=35, slim=.86)
    red = Sculpt(cell=.0055, tris=700, blend=.012).under(m @ frame((0, .725, .04), pitch=-.05)).paint(lambda p: srgb('#c96a50'), .55)
    for x in (1, -1):
        red.ball((x * .043, -.034, .066), (.034, .032, .034))
    cheeks.clay(red)
    cheeks.pivot = tuple(at(m, 0, .70, .10))
    hide = lambda p: srgb('#a9794b') * (1 + .18 * wobble(p, .12) - .25 * np.exp(-(p[:, 0] / .02) ** 2))[:, None]
    k = Sculpt(cell=.016, tris=3400, blend=.07, soft=.005).under(m).paint(hide, .55)
    k.ball((0, .26, .62), (.29, .26, .40), relief=lambda p: .006 * wobble(p, .10))
    k.path([(0, .42, .36), (0, .56, .24), (0, .665, .165)], [.11, .050, .022], blend=.05)
    for x, z in ((.20, .40), (-.20, .40), (.20, .88), (-.20, .88)):      # tied where the legs were
        k.path([(x, .30, z), (x * 1.55, .30, z + (.06 if z > .6 else -.02)), (x * 1.95, .27, z + (.10 if z > .6 else -.03))], [.075, .040, .030], blend=.04)
    bag.clay(k)
    for x, z in ((.20, .40), (-.20, .40), (.20, .88), (-.20, .88)):
        c = at(m, x * 1.62, .295, z + (.07 if z > .6 else -.02))
        bag.tube([c + V(math.cos(t) * .030, math.sin(t) * .036, math.sin(t * 2) * .006) for t in np.linspace(0, 6.283, 11)], .008, '#e0cfa4', .9, 4)
    bag.pivot = tuple(at(m, 0, .64, .17))
    return [boy, bag, cheeks]


SCENES = dict(boots=boots, heron=heron, captain=captain, skin=skin)
